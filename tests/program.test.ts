import { expect, it } from "vitest";
import { dataSchema, initialData } from "../src/domain/model";
import {
  installProgram,
  lastRoutineSession,
  program,
} from "../src/domain/program";
import { transition } from "../src/domain/transitions";
import { activeSession } from "../src/domain/selectors";
const context = {
  now: "2026-11-27T10:00:00.000Z",
  day: "2026-11-27",
  seed: "test",
};
it("installs the five routines once, preserves prior IDs, and keeps all planned sets at least three", () => {
  const old = initialData();
  const data = installProgram(old);
  expect(dataSchema.safeParse(data).success).toBe(true);
  expect(data.routines.map((r) => r.name)).toEqual([
    "Push 1",
    "Push 2",
    "Pull 1",
    "Pull 2",
    "Legs",
  ]);
  expect(data.routines[0].id).toBe(old.routines[0].id);
  expect(data.routines[2].id).toBe(old.routines[1].id);
  expect(
    data.routines.flatMap((r) => r.items).every((i) => i.defaultSets >= 3),
  ).toBe(true);
  expect(
    data.routines[1].items.map((i) => [i.defaultSets, i.targetReps]),
  ).toEqual([
    [4, 12],
    [4, 8],
    [4, 12],
    [3, 10],
    [4, 12],
  ]);
  expect(data.routines[2].items[0].defaultSets).toBe(3);
  expect(installProgram(data)).toBe(data);
  expect(old.settings.programRevision).toBeUndefined();
  data.routines[0].name = "My edit";
  expect(installProgram(data).routines[0].name).toBe("My edit");
});
it("preserves completed and active records and their last workout dates", () => {
  let old = initialData();
  old = transition(
    old,
    { type: "start", routineId: old.routines[0].id, day: "2026-11-26" },
    context,
  );
  const s = activeSession(old)!;
  old = transition(
    old,
    {
      type: "session",
      id: s.id,
      change: (s) =>
        Object.assign(s.exercises[0].sets[0], {
          weight: "60",
          reps: "10",
          completedAt: context.now,
        }),
    },
    context,
  );
  old = transition(old, { type: "finish", id: s.id }, context);
  old = transition(
    old,
    { type: "start", routineId: old.routines[1].id },
    { ...context, seed: "active" },
  );
  const data = installProgram(old);
  expect(data.sessions).toEqual(old.sessions);
  expect(lastRoutineSession(data, data.routines[0].id)?.day).toBe("2026-11-26");
  expect(lastRoutineSession(data, data.routines[1].id)).toBeUndefined();
  expect(lastRoutineSession(data, data.routines[2].id)).toBeUndefined();
});
it("starts timed sets at 60 seconds and labels per-side exercises", () => {
  let data = installProgram(initialData());
  data = transition(
    data,
    { type: "start", routineId: data.routines[4].id },
    context,
  );
  const s = activeSession(data)!;
  const farmer = s.exercises.at(-1)!;
  expect(farmer.measure).toBe("seconds");
  expect(farmer.sets.map((s) => s.reps)).toEqual(["60", "60", "60"]);
  const fresh = installProgram(initialData());
  const pull = transition(
    fresh,
    { type: "start", routineId: fresh.routines[3].id },
    context,
  );
  expect(activeSession(pull)!.exercises.at(-1)).toMatchObject({
    perSide: true,
    targetReps: 15,
  });
});
it("keeps unspecified reps blank and omits hammer curls from Pull 1", () => {
  const data = installProgram(initialData());
  const next = transition(
    data,
    { type: "start", routineId: data.routines[0].id },
    context,
  );
  expect(
    activeSession(next)!.exercises.every((e) =>
      e.sets.every((s) => s.reps === ""),
    ),
  ).toBe(true);
  expect(program[2].items.some(([name]) => /hammer/i.test(name))).toBe(false);
});
it.each([
  ["Legs", "Prone leg curl", "Seated leg curl"],
  ["Pull 1", "Dumbbell reverse curl", "Dumbbell wrist curl"],
  ["Push 1", "Barbell wrist curl", "Barbell reverse wrist curl"],
])(
  "corrects an existing %s exercise without touching its logged sets",
  (routineName, name, oldName) => {
    let old = installProgram(initialData());
    const routine = old.routines.find((r) => r.name === routineName)!;
    const exercise = old.exercises.find((e) => e.name === name)!;
    expect(routine.items.some((i) => i.exerciseId === exercise.id)).toBe(true);
    delete old.settings.exerciseLabelRevision;
    for (const entry of old.exercises) {
      if (entry.name === "Dumbbell reverse curl")
        entry.name = "Dumbbell wrist curl";
      if (entry.name === "Barbell wrist curl")
        entry.name = "Barbell reverse wrist curl";
    }
    exercise.name = oldName;
    old.exercises.push({ ...exercise, id: "unrelated", name: oldName });
    old = transition(old, { type: "start", routineId: routine.id }, context);
    const snapshot = activeSession(old)!.exercises.find(
      (e) => e.exerciseId === exercise.id,
    )!;
    Object.assign(snapshot.sets[0], {
      weight: "22.5",
      reps: "11",
      note: "Keep this",
      completedAt: context.now,
    });
    const corrected = installProgram(old);
    expect(corrected.routines).toEqual(old.routines);
    expect(corrected.exercises.find((e) => e.id === exercise.id)?.name).toBe(
      name,
    );
    expect(corrected.exercises.find((e) => e.id === "unrelated")?.name).toBe(
      oldName,
    );
    expect(
      activeSession(corrected)!.exercises.find(
        (e) => e.exerciseId === exercise.id,
      ),
    ).toEqual({ ...snapshot, name });
    expect(installProgram(corrected)).toBe(corrected);
    expect(snapshot.name).toBe(oldName);
  },
);
