import { describe, expect, it } from "vitest";
import { installProgram } from "../src/domain/program";
import { initialData } from "../src/domain/model";
import {
  exportBackup,
  parseBackup,
  WorkoutStore,
  type StorageAdapter,
} from "../src/storage/storage";
function memory(raw: string | null = null) {
  let value = raw;
  let failRead = false;
  let failWrite = false;
  let tail = Promise.resolve();
  const adapter: StorageAdapter = {
    read: () => {
      if (failRead) throw new Error("read denied");
      return value;
    },
    write: (raw) => {
      if (failWrite) throw new Error("quota exceeded");
      value = raw;
    },
    lock: (work) => {
      const result = tail.then(work);
      tail = result.then(
        () => {},
        () => {},
      );
      return result;
    },
  };
  return {
    adapter,
    get raw() {
      return value;
    },
    readFailure: (fail: boolean) => {
      failRead = fail;
    },
    writeFailure: (fail: boolean) => {
      failWrite = fail;
    },
  };
}
describe("storage ownership and recovery", () => {
  it("writes one coherent envelope and survives reopening", async () => {
    const m = memory();
    const store = new WorkoutStore(m.adapter);
    store.dispatch({ type: "start" });
    expect(await store.flush()).toBe(true);
    const next = new WorkoutStore(m.adapter);
    expect(next.getSnapshot().data).toEqual(store.getSnapshot().data);
    expect(next.getSnapshot().status).toBe("saved");
  });
  it("retains edits on quota failure, exports them, and retries", async () => {
    const m = memory();
    const store = new WorkoutStore(m.adapter);
    await store.flush();
    const before = m.raw;
    m.writeFailure(true);
    store.dispatch({ type: "start" });
    expect(await store.flush()).toBe(false);
    expect(m.raw).toBe(before);
    expect(store.getSnapshot().status).toBe("error");
    expect(
      parseBackup(exportBackup(store.getSnapshot().data!)).sessions,
    ).toHaveLength(1);
    m.writeFailure(false);
    expect(await store.flush()).toBe(true);
    expect(store.getSnapshot().status).toBe("saved");
  });
  it.each([
    "{broken",
    JSON.stringify({ revision: 1, writer: "other", data: { version: 99 } }),
  ])("does not overwrite unreadable/unsupported content", async (raw) => {
    const m = memory(raw);
    const store = new WorkoutStore(m.adapter);
    expect(store.getSnapshot().data).toBeNull();
    expect(store.getSnapshot().recovery).toBe(raw);
    expect(await store.flush()).toBe(false);
    expect(m.raw).toBe(raw);
  });
  it("does not silently reset when reads fail", async () => {
    const m = memory("keep me");
    m.readFailure(true);
    const store = new WorkoutStore(m.adapter);
    expect(store.getSnapshot().status).toBe("blocked");
    expect(await store.replace(initialData())).toBe(false);
    expect(m.raw).toBe("keep me");
  });
  it("serializes two tabs and keeps the losing draft on conflict", async () => {
    const m = memory();
    const a = new WorkoutStore(m.adapter);
    await a.flush();
    const b = new WorkoutStore(m.adapter);
    a.dispatch({ type: "routine", name: "Tab A" });
    b.dispatch({ type: "routine", name: "Tab B" });
    const results = await Promise.all([a.flush(), b.flush()]);
    expect(results).toEqual([true, false]);
    expect(b.getSnapshot().status).toBe("conflict");
    expect(b.getSnapshot().data!.routines.at(-1)!.name).toBe("Tab B");
    expect(JSON.parse(m.raw!).data.routines.at(-1).name).toBe("Tab A");
    b.loadRemote();
    expect(b.getSnapshot().data!.routines.at(-1)!.name).toBe("Tab A");
  });
  it("updates clean tabs but never overwrites a dirty tab on storage event", async () => {
    const m = memory();
    const a = new WorkoutStore(m.adapter);
    await a.flush();
    const b = new WorkoutStore(m.adapter);
    a.dispatch({ type: "routine", name: "New" });
    await a.flush();
    b.externalChange();
    expect(b.getSnapshot().data).toEqual(a.getSnapshot().data);
    b.dispatch({ type: "start" });
    a.dispatch({ type: "routine", name: "Another" });
    await a.flush();
    b.externalChange();
    expect(b.getSnapshot().status).toBe("conflict");
    expect(b.getSnapshot().data!.sessions).toHaveLength(1);
  });
  it("persists edits made while a save is pending", async () => {
    const m = memory();
    const store = new WorkoutStore(m.adapter);
    const save = store.flush();
    store.dispatch({ type: "routine", name: "During write" });
    await save;
    expect(JSON.parse(m.raw!).data.routines.at(-1).name).toBe("During write");
  });
  it("supports undo without resetting the saved revision", async () => {
    const m = memory();
    const store = new WorkoutStore(m.adapter);
    await store.flush();
    store.dispatch({ type: "start" });
    await store.flush();
    store.undo();
    await store.flush();
    expect(store.getSnapshot().data!.sessions).toHaveLength(0);
    expect(JSON.parse(m.raw!).revision).toBe(3);
  });
});
describe("atomic backups", () => {
  it("round trips every entity including active/correction/settings", () => {
    const data = initialData();
    expect(parseBackup(exportBackup(data))).toEqual(installProgram(data));
    const m = memory();
    const store = new WorkoutStore(m.adapter);
    store.dispatch({ type: "start" });
    expect(parseBackup(exportBackup(store.getSnapshot().data!))).toEqual(
      store.getSnapshot().data,
    );
  });
  it("validates nested content and references before mutation", async () => {
    const m = memory();
    const store = new WorkoutStore(m.adapter);
    await store.flush();
    const original = m.raw;
    const data = initialData();
    data.routines[0].items[0].exerciseId = "not real";
    expect(() => parseBackup(exportBackup(data))).toThrow();
    await expect(store.replace(data)).rejects.toThrow();
    expect(m.raw).toBe(original);
  });
  it("failed replacement does not change data or disk", async () => {
    const m = memory();
    const store = new WorkoutStore(m.adapter);
    await store.flush();
    const before = store.getSnapshot().data;
    const raw = m.raw;
    m.writeFailure(true);
    expect(await store.replace(initialData())).toBe(false);
    expect(store.getSnapshot().data).toBe(before);
    expect(m.raw).toBe(raw);
    m.writeFailure(false);
    const candidate = initialData();
    expect(await store.replace(candidate)).toBe(true);
    expect(store.getSnapshot().data).toEqual(installProgram(candidate));
  });
  it("will not replace a concurrently changed log", async () => {
    const m = memory();
    const a = new WorkoutStore(m.adapter);
    await a.flush();
    const b = new WorkoutStore(m.adapter);
    a.dispatch({ type: "start" });
    await a.flush();
    expect(await b.replace(initialData())).toBe(false);
    expect(JSON.parse(m.raw!).data.sessions).toHaveLength(1);
  });
});

it("retries safely after a failed restore without applying the rejected candidate", async () => {
  const m = memory();
  const store = new WorkoutStore(m.adapter);
  await store.flush();
  const original = store.getSnapshot().data;
  m.writeFailure(true);
  expect(await store.replace(initialData())).toBe(false);
  m.writeFailure(false);
  expect(await store.flush()).toBe(true);
  expect(store.getSnapshot().data).toEqual(original);
  expect(store.getSnapshot().status).toBe("saved");
});
it("round trips a full log with active work, correction, rest and settings", async () => {
  const m = memory();
  const store = new WorkoutStore(m.adapter);
  const routineId = store.getSnapshot().data!.routines[0].id;
  store.dispatch({ type: "start", routineId });
  let session = store.getSnapshot().data!.sessions[0];
  store.dispatch({
    type: "session",
    id: session.id,
    change: (s) => {
      Object.assign(s.exercises[0].sets[0], { weight: "0", reps: "12" });
    },
  });
  session = store.getSnapshot().data!.sessions[0];
  store.dispatch({
    type: "complete",
    sessionId: session.id,
    exerciseId: session.exercises[0].id,
    setId: session.exercises[0].sets[0].id,
  });
  store.dispatch({ type: "finish", id: session.id });
  store.dispatch({ type: "correct", id: session.id });
  store.dispatch({ type: "start" });
  store.dispatch({ type: "settings", restSeconds: 180 });
  store.dispatch({ type: "rest", seconds: 45 });
  const candidate = parseBackup(exportBackup(store.getSnapshot().data!));
  expect(candidate.correction).not.toBeNull();
  expect(candidate.timer).not.toBeNull();
  expect(candidate.sessions).toHaveLength(2);
  await store.flush();
  const restored = new WorkoutStore(memory().adapter);
  expect(await restored.replace(candidate)).toBe(true);
  expect(restored.getSnapshot().data).toEqual(candidate);
});
