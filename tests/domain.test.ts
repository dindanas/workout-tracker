import { describe, expect, it } from "vitest";
import {
  blankSet,
  dataSchema,
  defaultSetsSchema,
  initialData,
  localDay,
  uid,
  setError,
  type Data,
} from "../src/domain/model";
import {
  activeSession,
  completedSets,
  history,
  previousPerformance,
} from "../src/domain/selectors";
import { transition as reduce, type Action } from "../src/domain/transitions";
const transition = (data: Data, action: Action) =>
  reduce(data, action, {
    now: new Date().toISOString(),
    day: localDay(),
    seed: uid(),
  });
function started(data = initialData(), day = "2026-06-10") {
  return transition(data, {
    type: "start",
    routineId: data.routines[0].id,
    day,
  });
}
function log(data: Data, weight = "60", reps = "8") {
  const s = activeSession(data)!;
  const e = s.exercises[0];
  data = transition(data, {
    type: "session",
    id: s.id,
    change: (draft) => {
      Object.assign(draft.exercises[0].sets[0], { weight, reps });
    },
  });
  return transition(data, {
    type: "complete",
    sessionId: s.id,
    exerciseId: e.id,
    setId: e.sets[0].id,
  });
}
function finished(data: Data) {
  return transition(data, { type: "finish", id: activeSession(data)!.id });
}
describe("input and structure validation", () => {
  it.each([
    ["0", "1"],
    ["60.5", "8"],
    [".5", "8"],
    ["5.", "8"],
    ["60,5", "8"],
    [" 60 ", " 8 "],
  ])("accepts deliberate kg/reps %s %s", (weight, reps) =>
    expect(setError({ weight, reps })).toBeNull(),
  );
  it.each([
    ["", "8"],
    ["-5", "8"],
    ["Infinity", "8"],
    ["NaN", "8"],
    ["1e3", "8"],
    ["10001", "8"],
    ["60", "abc"],
    ["60", "0"],
    ["60", "1.5"],
    ["60", "1001"],
    ["60", ""],
  ])("rejects invalid completed values %s %s", (weight, reps) =>
    expect(setError({ weight, reps })).toBeTruthy(),
  );
  it("allows partial draft text but never marks it performed", () => {
    const data = started();
    const s = activeSession(data)!;
    const next = transition(data, {
      type: "session",
      id: s.id,
      change: (draft) => {
        draft.exercises[0].sets[0].reps = "abc";
      },
    });
    expect(dataSchema.safeParse(next).success).toBe(true);
    expect(completedSets(activeSession(next)!)).toHaveLength(0);
    expect(() => log(data, "-5")).toThrow();
    expect(() => finished(next)).toThrow();
  });
  it.each([0, -1, 1.5, 13, NaN, Infinity])(
    "rejects invalid default count %s",
    (count) => expect(defaultSetsSchema.safeParse(count).success).toBe(false),
  );
  it("checks IDs, references, dates, unit and version", () => {
    const data = initialData();
    for (const modify of [
      (d: Data) => {
        d.exercises[1].id = d.exercises[0].id;
      },
      (d: Data) => {
        d.routines[0].items[0].exerciseId = "missing";
      },
      (d: Data) => {
        d.unit = "lb" as "kg";
      },
      (d: Data) => {
        d.version = 99 as 3;
      },
    ]) {
      const next = structuredClone(data);
      modify(next);
      expect(dataSchema.safeParse(next).success).toBe(false);
    }
    expect(() => started(data, "2026-02-30")).toThrow();
  });
});
it("rejects imported identifiers that cannot be used in hash routes", () => {
  const data = initialData();
  data.routines[0].id = "routine/fragment";
  expect(dataSchema.safeParse(data).success).toBe(false);
});
describe("lifecycle and identity", () => {
  it("is pure, starts once, and makes unique routine-item/session/set identities", () => {
    const data = initialData();
    const next = started(data);
    expect(data.sessions).toHaveLength(0);
    const context = {
      now: "2026-06-10T10:00:00.000Z",
      day: "2026-06-10",
      seed: "deterministic",
    };
    expect(reduce(data, { type: "start" }, context)).toEqual(
      reduce(data, { type: "start" }, context),
    );
    expect(() => started(next)).toThrow();
    const s = activeSession(next)!;
    expect(s.exercises[0].id).not.toBe(data.routines[0].items[0].id);
    expect(s.exercises[0].routineItemId).toBe(data.routines[0].items[0].id);
    expect(s.exercises[0].sets[0].id).not.toBe(s.exercises[0].sets[1].id);
  });
  it("finishes only performed work, rejects duplicate finish, repeats with defaults", () => {
    const data = finished(log(started()));
    const s = history(data)[0];
    expect(completedSets(s)).toHaveLength(1);
    expect(s.exercises).toHaveLength(1);
    expect(() => transition(data, { type: "finish", id: s.id })).toThrow();
    const repeat = transition(data, { type: "start", repeatId: s.id });
    expect(activeSession(repeat)!.exercises[0].sets[0]).toMatchObject({
      weight: "60",
      reps: "8",
      completedAt: null,
    });
  });
  it("keeps historical names and continuity across exercise and routine renames", () => {
    let data = finished(log(started()));
    const old = history(data)[0];
    const exerciseId = old.exercises[0].exerciseId;
    data = transition(data, {
      type: "rename-exercise",
      id: exerciseId,
      name: "Renamed bench",
    });
    data = transition(data, {
      type: "routine",
      id: data.routines[0].id,
      name: "Renamed push",
    });
    data = started(data, "2026-06-11");
    expect(activeSession(data)!.name).toBe("Renamed push");
    expect(activeSession(data)!.exercises[0].name).toBe("Renamed bench");
    expect(history(data)[0].name).toBe("Push");
    expect(history(data)[0].exercises[0].name).toBe("Bench press");
    expect(
      previousPerformance(data, exerciseId, activeSession(data))!.sets[0]
        .weight,
    ).toBe("60");
  });
  it("stores a durable correction separately and cancels without touching history", () => {
    let data = finished(log(started()));
    const original = history(data)[0];
    data = transition(data, { type: "correct", id: original.id });
    data = transition(data, {
      type: "session",
      id: original.id,
      change: (s) => {
        s.exercises[0].sets[0].weight = "";
        s.exercises[0].sets[0].completedAt = null;
      },
    });
    expect(history(data)[0]).toEqual(original);
    expect(dataSchema.safeParse(data).success).toBe(true);
    expect(() =>
      transition(data, { type: "finish", id: original.id }),
    ).toThrow();
    data = transition(data, { type: "cancel-correction" });
    expect(history(data)[0]).toEqual(original);
  });
  it("commits valid corrections and deletes without losing exercise references", () => {
    let data = finished(log(started()));
    const original = history(data)[0];
    data = transition(data, { type: "correct", id: original.id });
    data = transition(data, {
      type: "session",
      id: original.id,
      change: (s) => {
        s.exercises[0].sets[0].weight = "80";
      },
    });
    data = transition(data, { type: "finish", id: original.id });
    expect(history(data)[0].exercises[0].sets[0].weight).toBe("80");
    data = transition(data, {
      type: "delete-routine",
      id: data.routines[0].id,
    });
    expect(dataSchema.safeParse(data).success).toBe(true);
    data = transition(data, { type: "delete-session", id: original.id });
    expect(history(data)).toHaveLength(0);
  });
  it("rest timer is an absolute timestamp, is adjustable, and clears on finish", () => {
    let data = log(started());
    expect(Date.parse(data.timer!.endAt)).toBeGreaterThan(Date.now());
    data = transition(data, { type: "rest", seconds: 120 });
    expect(Date.parse(data.timer!.endAt) - Date.now()).toBeGreaterThan(119000);
    expect(finished(data).timer).toBeNull();
  });
  it("duplicates routines with new items, same reusable exercise identity", () => {
    const data = initialData();
    const next = transition(data, {
      type: "duplicate-routine",
      id: data.routines[0].id,
    });
    const copy = next.routines.at(-1)!;
    expect(copy.id).not.toBe(data.routines[0].id);
    expect(copy.items[0].id).not.toBe(data.routines[0].items[0].id);
    expect(copy.items[0].exerciseId).toBe(data.routines[0].items[0].exerciseId);
  });
});
describe("latest applicable completed performance", () => {
  it("regression: 60×8 then 70×10 suggests 70×10", () => {
    let data = finished(log(started()));
    data = finished(log(started(data, "2026-06-11"), "70", "10"));
    data = started(data, "2026-06-12");
    expect(
      previousPerformance(data, data.exercises[0].id, activeSession(data))!
        .sets[0],
    ).toMatchObject({ weight: "70", reps: "10" });
  });
  it("excludes future days for backdated sessions and sorts by day then started timestamp", () => {
    let data = finished(log(started()));
    data = finished(log(started(data, "2026-06-12"), "70", "10"));
    data = started(data, "2026-06-11");
    expect(history(data).map((s) => s.day)).toEqual([
      "2026-06-12",
      "2026-06-10",
    ]);
    expect(
      previousPerformance(data, data.exercises[0].id, activeSession(data))!
        .sets[0].weight,
    ).toBe("60");
  });
  it("uses start timestamp for same-day ties, then stable IDs", () => {
    let data = finished(log(started()));
    data = finished(log(started(data), "70", "10"));
    data.sessions[0].startedAt = "2026-06-10T10:00:00.000Z";
    data.sessions[1].startedAt = "2026-06-10T11:00:00.000Z";
    expect(
      previousPerformance(data, data.exercises[0].id)!.sets[0].weight,
    ).toBe("70");
    data.sessions[1].startedAt = data.sessions[0].startedAt;
    expect(history(data)[0].id).toBe(
      [data.sessions[0].id, data.sessions[1].id].sort().reverse()[0],
    );
  });
  it("never merges duplicate names or includes skipped/unperformed work", () => {
    let data = finished(log(started()));
    data = started(data, "2026-06-11");
    const s = activeSession(data)!;
    data = transition(data, {
      type: "add-exercise",
      target: "session",
      targetId: s.id,
      name: "Bench press",
    });
    const duplicate = activeSession(data)!.exercises.at(-1)!;
    expect(previousPerformance(data, duplicate.exerciseId)).toBeNull();
    data = transition(data, {
      type: "session",
      id: s.id,
      change: (s) => {
        s.exercises[0].skipped = true;
        Object.assign(s.exercises[1].sets[0], {
          weight: "0",
          reps: "8",
          completedAt: new Date().toISOString(),
        });
        s.exercises[2].sets.push(blankSet());
      },
    });
    data = finished(data);
    expect(
      previousPerformance(data, data.exercises[0].id)!.sets[0].weight,
    ).toBe("60");
  });
});
describe("local calendar days", () => {
  it.each([
    ["Pacific/Auckland", "2026-01-01T11:30:00Z", "2026-01-02"],
    ["America/Los_Angeles", "2026-01-02T07:30:00Z", "2026-01-01"],
  ])("handles midnight in %s", (tz, instant, day) => {
    const previous = process.env.TZ;
    process.env.TZ = tz;
    try {
      expect(localDay(new Date(instant))).toBe(day);
    } finally {
      process.env.TZ = previous;
    }
  });
});

describe("editable defaults and active exercise changes", () => {
  it("prefills routine values, including zero, but counts only Done sets", () => {
    let data = started(finished(log(started(), "0", "12")), "2026-06-11");
    const s = activeSession(data)!;
    expect(s.exercises[0].sets[0]).toMatchObject({
      weight: "0",
      reps: "12",
      note: "",
      completedAt: null,
    });
    expect(s.exercises[0].sets[1]).toMatchObject({ weight: "", reps: "" });
    expect(completedSets(s)).toHaveLength(0);
    expect(() => finished(data)).toThrow();
    data = transition(data, {
      type: "complete",
      sessionId: s.id,
      exerciseId: s.exercises[0].id,
      setId: s.exercises[0].sets[0].id,
    });
    expect(completedSets(history(finished(data))[0])[0]).toMatchObject({
      weight: "0",
      reps: "12",
    });
  });
  it("preserves deliberate clearing and manual overrides", () => {
    let data = started(finished(log(started())), "2026-06-11");
    const s = activeSession(data)!;
    data = transition(data, {
      type: "session",
      id: s.id,
      change: (draft) => {
        draft.exercises[0].sets[0].weight = "";
      },
    });
    expect(() =>
      transition(data, {
        type: "complete",
        sessionId: s.id,
        exerciseId: s.exercises[0].id,
        setId: s.exercises[0].sets[0].id,
      }),
    ).toThrow();
    data = log(data, "65.5", "9");
    expect(completedSets(activeSession(data)!)[0]).toMatchObject({
      weight: "65.5",
      reps: "9",
    });
  });
  it("uses prior values when backdated, and latest values when repeating older history", () => {
    let data = finished(log(started()));
    const old = history(data)[0];
    data = finished(log(started(data, "2026-06-12"), "70", "10"));
    expect(
      activeSession(started(data, "2026-06-11"))!.exercises[0].sets[0].weight,
    ).toBe("60");
    const repeated = transition(data, {
      type: "start",
      repeatId: old.id,
      day: "2026-06-13",
    });
    expect(activeSession(repeated)!.exercises[0].sets[0]).toMatchObject({
      weight: "70",
      reps: "10",
      completedAt: null,
    });
  });
  it("adds three sets and prefills matching indexes, including subsequently added sets", () => {
    let data = started();
    const old = activeSession(data)!;
    data = transition(data, {
      type: "session",
      id: old.id,
      change: (s) => {
        s.exercises[0].sets = Array.from({ length: 4 }, (_, i) => ({
          ...blankSet(),
          weight: String(60 + i),
          reps: String(8 + i),
          completedAt: new Date().toISOString(),
        }));
      },
    });
    data = finished(data);
    data = transition(data, { type: "start", day: "2026-06-11" });
    const id = activeSession(data)!.id;
    data = transition(data, {
      type: "add-exercise",
      target: "session",
      targetId: id,
      exerciseId: data.exercises[0].id,
    });
    const e = activeSession(data)!.exercises[0];
    expect(e.sets).toHaveLength(3);
    expect(e.sets.map((s) => s.weight)).toEqual(["60", "61", "62"]);
    data = transition(data, {
      type: "add-set",
      sessionId: id,
      sessionExerciseId: e.id,
    });
    expect(activeSession(data)!.exercises[0].sets[3]).toMatchObject({
      weight: "63",
      reps: "11",
      completedAt: null,
    });
    data = transition(data, {
      type: "add-set",
      sessionId: id,
      sessionExerciseId: e.id,
    });
    expect(activeSession(data)!.exercises[0].sets[4]).toMatchObject({
      weight: "",
      reps: "",
      completedAt: null,
    });
  });
  it("replaces in place with the replacement's history, never copies performed sets or changes a routine", () => {
    let data = started();
    let s = activeSession(data)!;
    data = transition(data, {
      type: "session",
      id: s.id,
      change: (s) => {
        Object.assign(s.exercises[1].sets[0], {
          weight: "30",
          reps: "12",
          completedAt: new Date().toISOString(),
          note: "Old note",
        });
      },
    });
    data = finished(data);
    const originalHistory = history(data);
    data = started(data, "2026-06-11");
    data = log(data);
    s = activeSession(data)!;
    const routines = structuredClone(data.routines);
    data = transition(data, {
      type: "replace-exercise",
      sessionId: s.id,
      sessionExerciseId: s.exercises[0].id,
      exerciseId: data.exercises[1].id,
    });
    const replacement = activeSession(data)!.exercises[0];
    expect(replacement.exerciseId).toBe(data.exercises[1].id);
    expect(replacement.sets).toHaveLength(3);
    expect(replacement.sets[0]).toMatchObject({
      weight: "30",
      reps: "12",
      completedAt: null,
      note: "",
    });
    expect(replacement.routineItemId).toBeNull();
    expect(data.routines).toEqual(routines);
    expect(history(data)).toEqual(originalHistory);
    expect(data.timer).toBeNull();
    data = transition(data, {
      type: "replace-exercise",
      sessionId: s.id,
      sessionExerciseId: replacement.id,
      name: "Rear delt dumbbell row",
    });
    expect(
      activeSession(data)!.exercises[0].sets.every(
        (set) => !set.weight && !set.reps && !set.completedAt,
      ),
    ).toBe(true);
  });
});
