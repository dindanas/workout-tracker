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
// Explicit aliases preserve movement/equipment distinctions; unknown custom names stay unknown.
const aliases: Record<string, string> = {
  "incline bench press": "Incline barbell bench press",
  "decline bench press": "Decline barbell bench press",
  dips: "Parallel-bar dip",
  "lateral raise db": "Dumbbell lateral raise",
  "lateral raise (cable)": "Cable lateral raise",
  "seated lateral raises": "Seated dumbbell lateral raise",
  "lat pulldown (wide)": "Wide-grip lat pulldown",
  "lat pulldown (neutral)": "Neutral-grip lat pulldown",
  "face pulls": "Face pull",
  "ab wheel": "Ab wheel rollout",
  "biceps curl (incline)": "Incline dumbbell curl",
  "seated incline bicep curl": "Incline dumbbell curl",
  "one arm dumbbell row": "One-arm dumbbell row",
  "db row": "One-arm dumbbell row",
  "dumbbell row": "One-arm dumbbell row",
  "rear delt (seated, dumbbell)": "Seated dumbbell reverse fly",
  "seated db rear delt raises": "Seated dumbbell reverse fly",
  "forearms (up) - dumbbell": "Dumbbell wrist curl",
  "forearms (down) - barbell": "Barbell reverse wrist curl",
  "shoulder press (machine)": "Machine shoulder press",
  "biceps curl (cable)": "Cable curl",
  "bench press (db)": "Dumbbell bench press",
  "bench db press": "Dumbbell bench press",
  "incline db press": "Incline dumbbell bench press",
  "assisted pullup (wide)": "Wide-grip assisted pull-up",
  "assisted pullup (neutral)": "Neutral-grip assisted pull-up",
  "assisted pull-ups (wide)": "Wide-grip assisted pull-up",
  "chin-ups": "Chin-up",
  "cable chest flyes": "Cable chest fly",
  "tricep extension (db)": "Dumbbell overhead triceps extension",
  "seated db tricep extensions": "Seated dumbbell overhead triceps extension",
  "tricep cable pushdown (one arm)": "Single-arm cable triceps pushdown",
  "barbell chest press": "Barbell bench press",
  "dumbbell chest press": "Dumbbell bench press",
  "reverse dumbbell fly": "Bent-over dumbbell reverse fly",
  "seated leg press": "Seated leg press",
  "hamstring curls (machine)": "Seated leg curl",
  "hip thrusts": "Hip thrust",
  "back extensions": "Back extension",
  "calf raises": "Calf raise",
  "weighted ab crunch": "Weighted abdominal crunch",
  "farmers walk": "Farmer’s walk",
  "ab - db side bend": "Dumbbell side bend",
};
// Variant defaults share contributions without collapsing their saved identities.
const variantBase: Record<string, string> = {
  "dumbbell lateral raise": "Lateral raise",
  "seated dumbbell lateral raise": "Lateral raise",
  "wide-grip lat pulldown": "Lat pulldown",
  "wide-grip assisted pull-up": "Assisted pull-up",
  "neutral-grip assisted pull-up": "Assisted pull-up",
  "decline barbell bench press": "Bench press",
  "barbell bench press": "Bench press",
  "seated dumbbell reverse fly": "Bent-over dumbbell reverse fly",
  "rear-delt dumbbell row": "Bent-over dumbbell reverse fly",
  "rear delt dumbbell row": "Bent-over dumbbell reverse fly",
  "prone leg curl": "Lying leg curl",
  "barbell wrist curl": "Wrist curl",
  "dumbbell reverse curl": "Reverse curl",
  "dumbbell wrist curl": "Wrist curl",
  "barbell reverse wrist curl": "Reverse wrist curl",
  "single-arm cable triceps pushdown": "Cable triceps pushdown",
  "seated dumbbell overhead triceps extension":
    "Dumbbell overhead triceps extension",
  "seated leg press": "Leg press",
  "weighted abdominal crunch": "Machine crunch",
  "dumbbell side bend": "Machine crunch",
};
export function canonicalExerciseName(name: string): string {
  const key = normalizeName(name);
  // Avoid chaining: equipment-specific canonical names must remain distinct.
  return (
    aliases[key] ??
    library.find((e) => normalizeName(e.name) === key)?.name ??
    name.trim()
  );
}
export function identify(name: string): Mapping {
  const canonical = canonicalExerciseName(name);
  const key = normalizeName(canonical);
  if (key === "upright row")
    return [
      { muscle: "Medial delts", credit: 1 },
      { muscle: "Upper traps", credit: 1 },
      { muscle: "Biceps", credit: 0.5 },
    ];
  if (key === "farmer’s walk")
    return [
      { muscle: "Forearms", credit: 1 },
      { muscle: "Upper traps", credit: 1 },
    ];
  const base = variantBase[key] ?? canonical;
  return structuredClone(
    library.find((e) => normalizeName(e.name) === normalizeName(base))
      ?.muscles ?? null,
  );
}
