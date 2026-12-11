import { z } from "zod";
import { mappingSchema, library, identify } from "./muscles";

const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid identifier");
const name = z.string().trim().min(1).max(120);
const timestamp = z.iso.datetime();
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T12:00:00Z`);
    return (
      !Number.isNaN(+parsed) && parsed.toISOString().slice(0, 10) === value
    );
  }, "Choose a valid calendar date");
export const defaultSetsSchema = z.number().int().min(1).max(12);
export const setSchema = z
  .strictObject({
    id,
    weight: z.string().max(20),
    reps: z.string().max(20),
    note: z.string().max(500),
    weightSuggested: z.boolean().optional(),
    repsSuggested: z.boolean().optional(),
    completedAt: timestamp.nullable(),
  })
  .superRefine((set, ctx) => {
    if (set.completedAt && setError(set))
      ctx.addIssue({ code: "custom", message: setError(set)! });
  });
export const sessionExerciseSchema = z
  .strictObject({
    id,
    exerciseId: id,
    routineItemId: id.nullable(),
    name,
    skipped: z.boolean(),
    muscles: mappingSchema,
    measure: z.enum(["reps", "seconds"]).optional(),
    perSide: z.boolean().optional(),
    targetReps: z.number().int().min(1).max(1000).optional(),
    sets: z.array(setSchema).max(100),
  })
  .refine(
    (ex) => !ex.skipped || ex.sets.every((set) => !set.completedAt),
    "Skipped exercises cannot contain completed sets",
  );
export const sessionSchema = z
  .strictObject({
    id,
    routineId: id.nullable(),
    name,
    day: date,
    startedAt: timestamp,
    finishedAt: timestamp.nullable(),
    status: z.enum(["active", "completed"]),
    exercises: z.array(sessionExerciseSchema).max(100),
  })
  .superRefine((s, ctx) => {
    if ((s.status === "completed") !== !!s.finishedAt)
      ctx.addIssue({
        code: "custom",
        message: "Inconsistent workout lifecycle",
      });
    if (
      s.status === "completed" &&
      !s.exercises.some(
        (e) => !e.skipped && e.sets.some((set) => set.completedAt),
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "A finished workout needs a completed set",
      });
    if (
      s.status === "completed" &&
      s.exercises.some(
        (e) => !e.skipped && e.sets.some((set) => !set.completedAt),
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Finished workouts cannot contain unfinished sets",
      });
  });
export const routineSchema = z.strictObject({
  id,
  name,
  items: z
    .array(
      z.strictObject({
        id,
        exerciseId: id,
        defaultSets: defaultSetsSchema,
        targetReps: z.number().int().min(1).max(1000).optional(),
        measure: z.enum(["reps", "seconds"]).optional(),
        perSide: z.boolean().optional(),
      }),
    )
    .max(100),
});
export const dataSchema = z
  .strictObject({
    version: z.literal(3),
    unit: z.literal("kg"),
    exercises: z
      .array(
        z.strictObject({
          id,
          name,
          muscles: mappingSchema,
          measure: z.enum(["reps", "seconds"]).optional(),
          perSide: z.boolean().optional(),
        }),
      )
      .max(2000),
    routines: z.array(routineSchema).max(500),
    sessions: z.array(sessionSchema).max(10000),
    correction: z
      .strictObject({ originalId: id, draft: sessionSchema })
      .nullable(),
    settings: z.strictObject({
      programRevision: z.literal(1).optional(),
      exerciseLabelRevision: z.literal(2).optional(),
      restSeconds: z.number().int().min(15).max(600),
      targets: z.record(z.string(), z.number().positive().max(100)).default({}),
    }),
    timer: z.strictObject({ sessionId: id, endAt: timestamp }).nullable(),
  })
  .superRefine((data, ctx) => {
    const error = (message: string) =>
      ctx.addIssue({ code: "custom", message });
    const ids: string[] = [];
    const collectSession = (s: Session) => {
      ids.push(s.id);
      s.exercises.forEach((e) => {
        ids.push(e.id);
        e.sets.forEach((set) => ids.push(set.id));
      });
    };
    data.exercises.forEach((e) => ids.push(e.id));
    data.routines.forEach((r) => {
      ids.push(r.id);
      r.items.forEach((item) => ids.push(item.id));
    });
    data.sessions.forEach(collectSession);
    if (new Set(ids).size !== ids.length) error("Duplicate IDs");
    const exerciseIds = new Set(data.exercises.map((e) => e.id));
    const validExercises = (s: Session) =>
      s.exercises.every((e) => exerciseIds.has(e.exerciseId));
    if (
      data.routines.some((r) =>
        r.items.some((item) => !exerciseIds.has(item.exerciseId)),
      ) ||
      data.sessions.some((s) => !validExercises(s))
    )
      error("Unknown exercise reference");
    if (data.sessions.filter((s) => s.status === "active").length > 1)
      error("Only one workout may be active");
    if (data.correction) {
      const original = data.sessions.find(
        (s) => s.id === data.correction!.originalId,
      );
      const draft = data.correction.draft;
      if (
        !original ||
        original.status !== "completed" ||
        draft.id !== original.id ||
        draft.status !== "active" ||
        !validExercises(draft)
      )
        error("Invalid correction draft");
      const draftIds = [
        draft.id,
        ...draft.exercises.flatMap((e) => [
          e.id,
          ...e.sets.map((set) => set.id),
        ]),
      ];
      const external = new Set(
        ids.filter(
          (value) =>
            !original ||
            ![
              original.id,
              ...original.exercises.flatMap((e) => [
                e.id,
                ...e.sets.map((set) => set.id),
              ]),
            ].includes(value),
        ),
      );
      if (
        new Set(draftIds).size !== draftIds.length ||
        draftIds.some((value) => external.has(value))
      )
        error("Duplicate correction IDs");
    }
    const active = data.sessions.find((s) => s.status === "active");
    if (data.timer && active?.id !== data.timer.sessionId)
      error("Timer must belong to the active workout");
  });
export type WorkoutSet = z.infer<typeof setSchema>;
export type SessionExercise = z.infer<typeof sessionExerciseSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Routine = z.infer<typeof routineSchema>;
export type Data = z.infer<typeof dataSchema>;
export const uid = () => crypto.randomUUID();
export const blankSet = (
  id: string = uid(),
  previous?: Pick<WorkoutSet, "weight" | "reps">,
): WorkoutSet => ({
  id,
  ...(previous
    ? { weightSuggested: !!previous.weight, repsSuggested: !!previous.reps }
    : {}),
  weight: previous?.weight ?? "",
  reps: previous?.reps ?? "",
  note: "",
  completedAt: null,
});
export function setError(
  set: Pick<WorkoutSet, "weight" | "reps">,
): string | null {
  const weight = set.weight.trim().replace(",", ".");
  if (
    !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(weight) ||
    !Number.isFinite(Number(weight)) ||
    Number(weight) > 10000
  )
    return "Enter a weight from 0 to 10,000 kg (0 for bodyweight).";
  if (
    !/^\d+$/.test(set.reps.trim()) ||
    !Number.isSafeInteger(Number(set.reps)) ||
    Number(set.reps) < 1 ||
    Number(set.reps) > 1000
  )
    return "Enter whole reps from 1 to 1,000.";
  return null;
}
export function localDay(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function initialData(): Data {
  const groups = [
    ["Push", "Bench press", "Overhead press", "Triceps extension"],
    ["Pull", "Deadlift", "Lat pulldown", "Biceps curl"],
    ["Legs", "Squat", "Leg press", "Calf raise"],
  ];
  const exercises = groups.flatMap((group) =>
    group
      .slice(1)
      .map((name) => ({ id: uid(), name, muscles: identify(name) })),
  );
  return {
    version: 3,
    unit: "kg",
    exercises: [
      ...exercises,
      ...library
        .filter((e) => !exercises.some((x) => x.name === e.name))
        .map((e) => ({ ...e, id: uid() })),
    ],
    routines: groups.map((group, index) => ({
      id: uid(),
      name: group[0],
      items: exercises
        .slice(index * 3, index * 3 + 3)
        .map((e) => ({ id: uid(), exerciseId: e.id, defaultSets: 3 })),
    })),
    sessions: [],
    correction: null,
    settings: { restSeconds: 90, targets: {} },
    timer: null,
  };
}
