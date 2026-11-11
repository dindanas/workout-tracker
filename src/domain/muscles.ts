import { z } from "zod";
export const muscles = [
  "Chest",
  "Front delts",
  "Medial delts",
  "Rear delts",
  "Lats",
  "Mid/upper back",
  "Upper traps",
  "Spinal erectors",
  "Triceps",
  "Biceps",
  "Forearms",
  "Quads",
  "Hamstrings",
  "Glutes",
  "Calves",
  "Abs/core",
] as const;
export type Muscle = (typeof muscles)[number];
export const mappingSchema = z
  .array(
    z.strictObject({
      muscle: z.enum(muscles),
      credit: z.union([z.literal(1), z.literal(0.5)]),
    }),
  )
  .max(16)
  .refine(
    (a) => new Set(a.map((x) => x.muscle)).size === a.length,
    "Each muscle may appear once",
  )
  .nullable();
export type Mapping = z.infer<typeof mappingSchema>;
const groups: [string, Muscle[], Muscle[]][] = [
  [
    "Bench press|Dumbbell bench press|Incline barbell bench press|Incline dumbbell bench press|Machine chest press|Push-up",
    ["Chest"],
    ["Triceps", "Front delts"],
  ],
  ["Cable chest fly|Dumbbell fly|Pec deck", ["Chest"], []],
  [
    "Overhead press|Dumbbell shoulder press|Machine shoulder press|Seated barbell shoulder press",
    ["Front delts"],
    ["Triceps"],
  ],
  [
    "Lateral raise|Cable lateral raise|Machine lateral raise",
    ["Medial delts"],
    [],
  ],
  [
    "Reverse pec deck|Bent-over dumbbell reverse fly|Cable reverse fly",
    ["Rear delts"],
    ["Mid/upper back"],
  ],
  ["Face pull", ["Rear delts", "Mid/upper back"], []],
  [
    "Lat pulldown|Pull-up|Chin-up|Assisted pull-up|Neutral-grip lat pulldown",
    ["Lats"],
    ["Biceps"],
  ],
  ["Straight-arm pulldown|Dumbbell pullover", ["Lats"], []],
  [
    "Barbell row|Seated cable row|Chest-supported row|Machine row|One-arm dumbbell row",
    ["Mid/upper back", "Lats"],
    ["Biceps", "Rear delts"],
  ],
  ["Dumbbell shrug|Barbell shrug|Machine shrug", ["Upper traps"], []],
  [
    "Triceps extension|Cable triceps pushdown|Overhead cable triceps extension|Dumbbell overhead triceps extension|Skull crusher",
    ["Triceps"],
    [],
  ],
  [
    "Close-grip bench press|Parallel-bar dip",
    ["Triceps", "Chest"],
    ["Front delts"],
  ],
  [
    "Biceps curl|Dumbbell curl|Cable curl|Preacher curl|Incline dumbbell curl",
    ["Biceps"],
    [],
  ],
  ["Hammer curl|Reverse curl", ["Forearms"], ["Biceps"]],
  ["Wrist curl|Reverse wrist curl", ["Forearms"], []],
  [
    "Squat|Front squat|Hack squat|Leg press|Goblet squat",
    ["Quads"],
    ["Glutes"],
  ],
  [
    "Bulgarian split squat|Walking lunge|Reverse lunge|Step-up",
    ["Quads", "Glutes"],
    [],
  ],
  ["Leg extension", ["Quads"], []],
  [
    "Romanian deadlift|Dumbbell Romanian deadlift|Good morning",
    ["Hamstrings", "Glutes"],
    ["Spinal erectors"],
  ],
  ["Deadlift", ["Glutes", "Spinal erectors"], ["Hamstrings", "Quads"]],
  ["Seated leg curl|Lying leg curl|Standing leg curl", ["Hamstrings"], []],
  ["Hip thrust|Glute bridge|Cable glute kickback", ["Glutes"], []],
  ["Back extension", ["Spinal erectors"], ["Glutes", "Hamstrings"]],
  ["Calf raise|Seated calf raise|Leg press calf raise", ["Calves"], []],
  [
    "Cable crunch|Machine crunch|Hanging knee raise|Ab wheel rollout",
    ["Abs/core"],
    [],
  ],
];
export const library = groups.flatMap(([names, primary, secondary]) =>
  names.split("|").map((name) => ({
    name,
    muscles: [
      ...primary.map((muscle) => ({ muscle, credit: 1 as const })),
      ...secondary.map((muscle) => ({ muscle, credit: 0.5 as const })),
    ],
  })),
);
export const normalizeName = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, " ");
export function identify(name: string): Mapping {
  return structuredClone(
    library.find((e) => normalizeName(e.name) === normalizeName(name))
      ?.muscles ?? null,
  );
}
