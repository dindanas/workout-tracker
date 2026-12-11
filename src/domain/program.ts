import { repairClassifications } from "./migration";
import type { Data } from "./model";
import {
  identify,
  normalizeName,
  canonicalExerciseName,
  type Mapping,
} from "./muscles";
import { history } from "./selectors";

type Entry = [
  name: string,
  sets: number,
  target?: number,
  measure?: "seconds",
  perSide?: boolean,
];
export const program: { name: string; prior?: string; items: Entry[] }[] = [
  {
    name: "Push 1",
    prior: "Push",
    items: [
      ["Incline bench press", 3],
      ["Bench press", 3],
      ["Cable chest flyes", 3],
      ["Overhead press", 3],
      ["Lateral raise (cable)", 3],
      ["Dumbbell reverse curl", 3],
      ["Barbell wrist curl", 3],
      ["Tricep cable pushdown (one arm)", 3],
    ],
  },
  {
    name: "Push 2",
    items: [
      ["Incline DB press", 4, 12],
      ["Bench DB press", 4, 8],
      ["Seated lateral raises", 4, 12],
      ["Dips", 3, 10],
      ["Seated DB Tricep extensions", 4, 12],
    ],
  },
  {
    name: "Pull 1",
    prior: "Pull",
    items: [
      ["Lat pulldown (wide)", 3],
      ["Lat pulldown (neutral)", 3],
      ["Chest-supported row", 3],
      ["Biceps curl (cable)", 3],
      ["Face pulls", 3],
      ["Dumbbell reverse curl", 3],
      ["Barbell wrist curl", 3],
      ["Ab wheel", 3],
    ],
  },
  {
    name: "Pull 2",
    items: [
      ["Chin-ups", 4],
      ["Assisted pull-ups (wide)", 3, 12],
      ["DB row", 4, 12],
      ["Seated incline bicep curl", 4, 10],
      ["Seated DB rear delt raises", 5, 15],
      ["Dumbbell reverse curl", 3],
      ["Barbell wrist curl", 3],
      ["AB - DB side bend", 3, 15, undefined, true],
    ],
  },
  {
    name: "Legs",
    items: [
      ["Seated leg press", 4],
      ["Prone leg curl", 3],
      ["Hip thrusts", 3],
      ["Back extensions", 3],
      ["Calf raises", 4],
      ["Weighted ab crunch", 3],
      ["Farmers walk", 3, 60, "seconds"],
    ],
  },
];
// Match known aliases to existing identities, so previous results remain available.
const aliases: Record<string, string[]> = {
  "Cable chest flyes": ["Cable chest fly"],
  "Incline DB press": ["Incline dumbbell bench press"],
  "Bench DB press": ["Dumbbell bench press"],
  "Lateral raise (cable)": ["Cable lateral raise"],
  "Seated lateral raises": ["Dumbbell lateral raise"],
  "Seated DB Tricep extensions": [
    "Overhead dumbbell triceps extension",
    "Triceps extension",
  ],
  "Lat pulldown (wide)": ["Wide-grip lat pulldown", "Lat pulldown"],
  "Lat pulldown (neutral)": ["Neutral-grip lat pulldown"],
  "Biceps curl (cable)": ["Cable curl"],
  "Chin-ups": ["Chin-up"],
  "Assisted pull-ups (wide)": ["Assisted pull-up"],
  "DB row": ["Dumbbell row"],
  "Seated incline bicep curl": ["Incline dumbbell curl"],
  "Seated DB rear delt raises": ["Reverse dumbbell fly"],
  "Seated leg press": ["Leg press"],

  "Hip thrusts": ["Hip thrust"],
  "Back extensions": ["Back extension"],
  "Calf raises": ["Calf raise"],
  "Weighted ab crunch": ["Cable crunch"],
  "Farmers walk": ["Farmer’s carry", "Farmer's walk"],
};
const primary: Record<string, string[]> = {
  "Incline bench press": ["Chest"],
  "Bench press": ["Chest"],
  "Cable chest flyes": ["Chest"],
  "Incline DB press": ["Chest"],
  "Bench DB press": ["Chest"],
  "Overhead press": ["Front delts"],
  "Lateral raise (cable)": ["Medial delts"],
  "Seated lateral raises": ["Medial delts"],
  "Tricep cable pushdown (one arm)": ["Triceps"],
  "Seated DB Tricep extensions": ["Triceps"],
  Dips: ["Chest", "Triceps"],
  "Lat pulldown (wide)": ["Lats"],
  "Lat pulldown (neutral)": ["Lats"],
  "Chin-ups": ["Lats"],
  "Assisted pull-ups (wide)": ["Lats"],
  "Chest-supported row": ["Mid/upper back"],
  "DB row": ["Lats", "Mid/upper back"],
  "Biceps curl (cable)": ["Biceps"],
  "Seated incline bicep curl": ["Biceps"],
  "Face pulls": ["Rear delts", "Mid/upper back"],
  "Seated DB rear delt raises": ["Rear delts"],
  "Forearms (up) - dumbbell": ["Forearms"],
  "Forearms (down) - barbell": ["Forearms"],
  "Farmers walk": ["Forearms", "Upper traps"],
  "Ab wheel": ["Abs/core"],
  "AB - DB side bend": ["Abs/core"],
  "Weighted ab crunch": ["Abs/core"],
  "Seated leg press": ["Quads"],
  "Hamstring curls (machine)": ["Hamstrings"],
  "Hip thrusts": ["Glutes"],
  "Back extensions": ["Spinal erectors"],
  "Calf raises": ["Calves"],
};
function mapping(name: string): Mapping {
  return (
    identify(name) ??
    (aliases[name] ?? []).map(identify).find((m) => m !== null) ??
    (primary[name]?.map((muscle) => ({ muscle, credit: 1 })) as Mapping) ??
    null
  );
}
// These are corrections to the existing program, not aliases for all lifters.
// Keep the library’s other movement and equipment variants distinct.
const programNameCorrections = [
  {
    routines: ["Legs"],
    oldNames: ["seated leg curl"],
    name: "Prone leg curl",
  },
  {
    routines: ["Push", "Push 1", "Pull", "Pull 1", "Pull 2"],
    oldNames: ["dumbbell wrist curl", "barbell wrist curl"],
    name: "Dumbbell reverse curl",
  },
  {
    routines: ["Push", "Push 1", "Pull", "Pull 1", "Pull 2"],
    oldNames: ["barbell reverse wrist curl", "dumbbell reverse curl"],
    name: "Barbell wrist curl",
  },
];

function correctProgramNames(current: Data): Data {
  if (current.settings.exerciseLabelRevision === 2) return current;
  const updates = new Map<string, (typeof programNameCorrections)[number]>();
  for (const routine of current.routines) {
    for (const item of routine.items) {
      const exercise = current.exercises.find((e) => e.id === item.exerciseId);
      if (!exercise) continue;
      const name = normalizeName(canonicalExerciseName(exercise.name));
      const correction = programNameCorrections.find(
        (entry) =>
          entry.routines.includes(routine.name) &&
          entry.oldNames.includes(name),
      );
      if (correction) updates.set(exercise.id, correction);
    }
  }
  const data = structuredClone(current);
  data.settings.exerciseLabelRevision = 2;
  for (const exercise of data.exercises) {
    const correction = updates.get(exercise.id);
    if (correction) exercise.name = correction.name;
  }
  for (const session of [
    ...data.sessions,
    ...(data.correction ? [data.correction.draft] : []),
  ]) {
    for (const exercise of session.exercises) {
      const correction = updates.get(exercise.exerciseId);
      if (
        correction &&
        correction.oldNames.includes(
          normalizeName(canonicalExerciseName(exercise.name)),
        )
      ) {
        exercise.name = correction.name;
      }
    }
  }
  return data;
}

export function installProgram(current: Data): Data {
  const corrected = correctProgramNames(current);
  if (corrected.settings.programRevision === 1) return corrected;
  const data = structuredClone(corrected);
  const ids = new Set<string>();
  data.exercises.forEach((e) => ids.add(e.id));
  data.routines.forEach((r) => {
    ids.add(r.id);
    r.items.forEach((i) => ids.add(i.id));
  });
  for (const s of [
    ...data.sessions,
    ...(data.correction ? [data.correction.draft] : []),
  ]) {
    ids.add(s.id);
    s.exercises.forEach((e) => {
      ids.add(e.id);
      e.sets.forEach((set) => ids.add(set.id));
    });
  }
  const id = (stem: string) => {
    let value = `program-${stem.replace(/[^a-z0-9]/gi, "-")}`;
    while (ids.has(value)) value += "-new";
    ids.add(value);
    return value;
  };
  const routines = program.map((plan) => {
    const existing =
      data.routines.find((r) => r.name === plan.name) ??
      data.routines.find((r) => r.name === plan.prior);
    return {
      id: existing?.id ?? id(plan.name),
      name: plan.name,
      items: plan.items.map(
        ([name, defaultSets, targetReps, measure, perSide]) => {
          const names = [name, ...(aliases[name] ?? [])].map((n) =>
            normalizeName(canonicalExerciseName(n)),
          );
          let exercise =
            data.exercises.find(
              (e) =>
                normalizeName(canonicalExerciseName(e.name)) ===
                normalizeName(canonicalExerciseName(name)),
            ) ??
            data.exercises.find((e) =>
              names.includes(normalizeName(canonicalExerciseName(e.name))),
            );
          if (!exercise) {
            exercise = {
              id: id(name),
              name: canonicalExerciseName(name),
              muscles: mapping(name),
            };
            data.exercises.push(exercise);
          }
          if (exercise.muscles === null) exercise.muscles = mapping(name);
          if (measure) exercise.measure = measure;
          if (perSide) exercise.perSide = true;
          const prior = existing?.items.find(
            (i) => i.exerciseId === exercise.id,
          );
          return {
            id: prior?.id ?? id(`${plan.name}-${name}`),
            exerciseId: exercise.id,
            defaultSets,
            ...(targetReps ? { targetReps } : {}),
            ...(measure ? { measure } : {}),
            ...(perSide ? { perSide } : {}),
          };
        },
      ),
    };
  });
  data.routines = routines;
  data.settings.programRevision = 1;
  return repairClassifications(data);
}
export function lastRoutineSession(data: Data, routineId: string) {
  return history(data).find((s) => s.routineId === routineId);
}
