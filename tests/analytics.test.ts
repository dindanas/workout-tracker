import { describe, it, expect } from "vitest";
import { initialData, type Data } from "../src/domain/model";
import { migrate } from "../src/domain/migration";
import { library, identify, mappingSchema } from "../src/domain/muscles";
import {
  period,
  volume,
  progression,
  weeklyHistory,
} from "../src/domain/analytics";
import { transition, type Action } from "../src/domain/transitions";
import {
  exportBackup,
  parseBackup,
  WorkoutStore,
} from "../src/storage/storage";
let seq = 0;
const act = (d: Data, a: Action) =>
  transition(d, a, {
    now: "2026-11-11T10:00:00Z",
    day: "2026-11-11",
    seed: `test-${++seq}`,
  });
function logged(day = "2026-11-11") {
  let d = initialData();
  d = act(d, { type: "start", routineId: d.routines[0].id, day });
  const s = d.sessions[0],
    e = s.exercises[0];
  d = act(d, {
    type: "session",
    id: s.id,
    change: (s) => {
      s.exercises[0].sets[0].weight = "60";
      s.exercises[0].sets[0].reps = "8";
    },
  });
  return act(d, {
    type: "complete",
    sessionId: s.id,
    exerciseId: e.id,
    setId: e.sets[0].id,
  });
}
function legacy(d: Data) {
  return {
    ...d,
    version: 2,
    exercises: d.exercises.slice(0, 9).map(({ id, name }) => ({ id, name })),
    sessions: d.sessions.map((s) => ({
      ...s,
      exercises: s.exercises.map((e) => {
        const { muscles: _, ...rest } = e;
        void _;
        return rest;
      }),
    })),
    settings: { restSeconds: d.settings.restSeconds },
    correction: null,
  };
}
const chest = (d: Data) =>
  volume(d, "2026-11-09", "2026-11-15").rows.find((r) => r.muscle === "Chest")!;
describe("volume and calendar accounting", () => {
  it("uses Monday–Sunday across year and DST boundaries", () => {
    expect(period("2026-01-01")).toEqual({
      start: "2025-12-29",
      end: "2026-01-04",
    });
    expect(period("2026-03-29")).toEqual({
      start: "2026-03-23",
      end: "2026-03-29",
    });
    expect(period("2026-11-11", true)).toEqual({
      start: "2026-11-05",
      end: "2026-11-11",
    });
  });
  it("counts direct and fractional active work exactly once, excluding incomplete sets", () => {
    const d = logged();
    expect(chest(d).total).toBe(1);
    expect(
      volume(d, "2026-11-09", "2026-11-15").rows.find(
        (r) => r.muscle === "Triceps",
      )?.indirect,
    ).toBe(0.5);
    expect(
      volume(d, "2026-11-09", "2026-11-15", false).rows.every((r) => !r.total),
    ).toBe(true);
    expect(chest(act(d, { type: "discard", id: d.sessions[0].id })).total).toBe(
      0,
    );
  });
  it("handles backdating, committed corrections, skipping and deletion", () => {
    let d = logged("2026-11-08");
    expect(chest(d).total).toBe(0);
    d = act(d, {
      type: "session",
      id: d.sessions[0].id,
      change: (s) => {
        s.day = "2026-11-11";
      },
    });
    d = act(d, { type: "finish", id: d.sessions[0].id });
    d = act(d, { type: "correct", id: d.sessions[0].id });
    d = act(d, {
      type: "session",
      id: d.sessions[0].id,
      change: (s) => {
        s.day = "2026-11-08";
      },
    });
    expect(chest(d).total).toBe(1);
    d = act(d, { type: "finish", id: d.sessions[0].id });
    expect(chest(d).total).toBe(0);
    d = act(d, { type: "delete-session", id: d.sessions[0].id });
    expect(progression(d, d.exercises[0].id)).toEqual([]);
  });
  it("does not count skipped work or correction drafts", () => {
    let d = logged();
    d = act(d, {
      type: "session",
      id: d.sessions[0].id,
      change: (s) => {
        s.exercises[0].skipped = true;
        s.exercises[0].sets[0].completedAt = null;
      },
    });
    expect(chest(d).total).toBe(0);
  });
});
describe("snapshot lifecycle", () => {
  it("keeps past and active assignments stable and repeats with new defaults", () => {
    let d = logged();
    const id = d.exercises[0].id;
    d = act(d, {
      type: "mapping",
      id,
      muscles: [{ muscle: "Triceps", credit: 1 }],
    });
    expect(chest(d).total).toBe(1);
    d = act(d, { type: "finish", id: d.sessions[0].id });
    d = act(d, { type: "start", repeatId: d.sessions[0].id });
    expect(d.sessions[1].exercises[0].muscles).toEqual([
      { muscle: "Triceps", credit: 1 },
    ]);
    d = act(d, {
      type: "mapping",
      id,
      muscles: [{ muscle: "Triceps", credit: 1 }],
      history: true,
    });
    expect(chest(d).total).toBe(0);
  });
  it("preserves ID-based progression through rename and duplicate routines", () => {
    let d = logged();
    d = act(d, { type: "finish", id: d.sessions[0].id });
    const id = d.exercises[0].id;
    d = act(d, { type: "rename-exercise", id, name: "My press" });
    d = act(d, { type: "duplicate-routine", id: d.routines[0].id });
    expect(progression(d, id)[0]).toMatchObject({
      weight: 60,
      reps: 8,
      day: "2026-11-11",
    });
    expect(d.routines.at(-1)?.items[0].exerciseId).toBe(id);
  });
  it("shows unknown mappings and allows multiple primary muscles", () => {
    const d = logged();
    d.sessions[0].exercises[0].muscles = null;
    expect(volume(d, "2026-11-09", "2026-11-15").unclassified).toBe(1);
    d.sessions[0].exercises[0].muscles = [
      { muscle: "Chest", credit: 1 },
      { muscle: "Triceps", credit: 1 },
    ];
    expect(chest(d).total).toBe(1);
    expect(
      mappingSchema.safeParse([
        { muscle: "Chest", credit: 1 },
        { muscle: "Chest", credit: 0.5 },
      ]).success,
    ).toBe(false);
  });
});
describe("migration and backup compatibility", () => {
  it("preserves v2 IDs, routines, settings, active work and timer", () => {
    const d = logged();
    d.settings.restSeconds = 180;
    const old = legacy(d);
    const migrated = migrate(old);
    expect(migrated.version).toBe(3);
    expect(migrated.routines).toEqual(old.routines);
    expect(migrated.sessions[0].exercises[0].sets).toEqual(
      old.sessions[0].exercises[0].sets,
    );
    expect(migrated.timer).toEqual(old.timer);
    expect(migrated.settings.restSeconds).toBe(180);
    expect(chest(migrated).total).toBe(1);
    expect(migrate(migrated)).toEqual(migrated);
  });
  it("accepts old backups, round trips v3, rejects corruption/future versions", () => {
    const old = legacy(logged());
    const migrated = parseBackup(
      JSON.stringify({
        format: "workout-tracker-backup",
        exportedAt: "2026-11-11T10:00:00Z",
        data: old,
      }),
    );
    expect(parseBackup(exportBackup(migrated))).toEqual(migrated);
    expect(() => migrate({ ...old, version: 99 })).toThrow();
    expect(() => migrate({ ...old, routines: [{ bad: true }] })).toThrow();
  });
  it("uses historical names conservatively and never overwrites raw storage on read", () => {
    const old = legacy(logged());
    old.exercises[0].name = "Unknown press";
    old.sessions[0].exercises[0].name = "Unknown press";
    let raw = JSON.stringify({ revision: 4, writer: "v2", data: old });
    const original = raw;
    const store = new WorkoutStore({
      read: () => raw,
      write: (x) => {
        raw = x;
      },
      lock: async (f) => f(),
    });
    expect(
      store.getSnapshot().data?.sessions[0].exercises[0].muscles,
    ).toBeNull();
    expect(raw).toBe(original);
  });
  it("curates a lightweight unique library and uses exact names", () => {
    expect(library.length).toBeGreaterThanOrEqual(50);
    expect(library.length).toBeLessThanOrEqual(80);
    expect(new Set(library.map((e) => e.name.toLowerCase())).size).toBe(
      library.length,
    );
    expect(identify("bench PRESS")).not.toBeNull();
    expect(identify("Bench press strange variation")).toBeNull();
  });
});
it("handles empty, sparse and substantial chronological data without losing reps", () => {
  expect(progression(initialData(), "missing")).toEqual([]);
  let d = logged();
  d = act(d, { type: "finish", id: d.sessions[0].id });
  const s = d.sessions[0];
  d.sessions = Array.from({ length: 500 }, (_, i) => ({
    ...structuredClone(s),
    id: `session-${i}`,
    day: i % 2 ? "2026-11-10" : "2026-11-11",
  }));
  const p = progression(d, d.exercises[0].id);
  expect(p).toHaveLength(500);
  expect(p[0].day).toBe("2026-11-10");
  expect(p.at(-1)?.reps).toBe(8);
  expect(weeklyHistory(d, "Chest", "2026-11-11", 12).at(-1)?.total).toBe(500);
});

it("migrates a durable correction without changing its original or timer", () => {
  let d = logged();
  d = act(d, { type: "finish", id: d.sessions[0].id });
  d = act(d, { type: "correct", id: d.sessions[0].id });
  d = act(d, {
    type: "session",
    id: d.sessions[0].id,
    change: (s) => {
      s.exercises[0].sets[0].note = "draft only";
    },
  });
  const old = legacy(d);
  const converted = migrate({
    ...old,
    correction: {
      originalId: d.correction!.originalId,
      draft: {
        ...old.sessions[0],
        status: "active",
        finishedAt: null,
        exercises: old.sessions[0].exercises.map((e) => ({
          ...e,
          sets: e.sets.map((s) => ({ ...s, note: "draft only" })),
        })),
      },
    },
  });
  expect(converted.correction?.draft.exercises[0].sets[0].note).toBe(
    "draft only",
  );
  expect(converted.sessions[0].exercises[0].sets[0].note).toBe("");
  expect(chest(converted).total).toBe(1);
});
it("preserves a full v2 exercise library instead of failing when seeding", () => {
  const old = legacy(logged());
  old.exercises.push(
    ...Array.from({ length: 2000 - old.exercises.length }, (_, i) => ({
      id: `custom-${i}`,
      name: `Custom ${i}`,
    })),
  );
  const converted = migrate(old);
  expect(converted.exercises).toHaveLength(2000);
  expect(converted.exercises.at(-1)?.name).toBe(old.exercises.at(-1)?.name);
});

it("reports rep and volume progress across all performed sets, not only the heaviest set", () => {
  let d = logged();
  const id = d.sessions[0].id;
  d = act(d, {
    type: "session",
    id,
    change: (s) => {
      s.exercises[0].sets.push({
        id: "second-set",
        weight: "50",
        reps: "10",
        note: "",
        completedAt: "2026-11-11T10:00:00.000Z",
      });
    },
  });
  d = act(d, { type: "finish", id });
  expect(progression(d, d.exercises[0].id)[0]).toMatchObject({
    weight: 60,
    reps: 8,
    totalReps: 18,
    loadVolume: 980,
    setCount: 2,
  });
});
