import { expect, it } from "vitest";
import { initialData } from "../src/domain/model";
import { identify, canonicalExerciseName } from "../src/domain/muscles";
import { migrate, repairClassifications } from "../src/domain/migration";
import { volume } from "../src/domain/analytics";
it.each([
  "Lat pulldown (wide)",
  "Lat pulldown (neutral)",
  "Face pulls",
  "Lateral raise DB",
  "Ab wheel",
  "Forearms (up) - dumbbell",
  "Forearms (down) - barbell",
  "Bench press (DB)",
  "Assisted pullup (wide)",
  "Tricep cable pushdown (one arm)",
])("recognises saved name %s and keeps its canonical name stable", (name) => {
  expect(identify(name)).not.toBeNull();
  const canonical = canonicalExerciseName(name);
  expect(canonicalExerciseName(canonical)).toBe(canonical);
  expect(identify(canonical)).toEqual(identify(name));
});
it("repairs missing historical Pull classifications without changing performance or explicit assignments", () => {
  const data = initialData();
  data.exercises[0].name = "Lat pulldown (wide)";
  data.exercises[0].muscles = null;
  data.sessions = [
    {
      id: "past",
      name: "Pull",
      routineId: null,
      day: "2026-11-24",
      startedAt: "2026-11-24T10:00:00.000Z",
      finishedAt: "2026-11-24T11:00:00.000Z",
      status: "completed",
      exercises: [
        {
          id: "ex",
          exerciseId: data.exercises[0].id,
          routineItemId: null,
          name: "Lat pulldown (wide)",
          muscles: null,
          skipped: false,
          sets: [
            {
              id: "set",
              weight: "50",
              reps: "12",
              note: "Keep",
              completedAt: "2026-11-24T10:10:00.000Z",
            },
          ],
        },
      ],
    },
  ];
  expect(volume(data, "2026-11-23", "2026-11-29").unclassified).toBe(1);
  const fixed = migrate(data);
  expect(volume(fixed, "2026-11-23", "2026-11-29").unclassified).toBe(0);
  expect(
    volume(fixed, "2026-11-23", "2026-11-29").rows.find(
      (r) => r.muscle === "Lats",
    )?.direct,
  ).toBe(1);
  expect(fixed.sessions[0].exercises[0].sets).toEqual(
    data.sessions[0].exercises[0].sets,
  );
  expect(fixed.exercises[0].id).toBe(data.exercises[0].id);
  expect(repairClassifications(fixed)).toEqual(fixed);
  data.exercises[0].muscles = [];
  data.sessions[0].exercises[0].muscles = [{ muscle: "Forearms", credit: 1 }];
  const custom = migrate(data);
  expect(custom.exercises[0].muscles).toEqual([]);
  expect(custom.sessions[0].exercises[0].muscles).toEqual([
    { muscle: "Forearms", credit: 1 },
  ]);
  expect(identify("My unusual machine")).toBeNull();
});
