import { identify } from "./muscles";
import type { Data } from "./model";

// Ordered rules put specific movements before broader names (rear-delt rows before rows).
// Existing backups need no new fields; unknown custom names receive searchable alternatives.
const groups = [
  {
    pattern: /face\s*pull|rear\s*delt|reverse\s*fly/,
    names: ["Face pulls", "Rear delt dumbbell row", "Reverse dumbbell fly"],
  },
  {
    pattern: /bench|chest\s*press/,
    names: [
      "Barbell chest press",
      "Dumbbell chest press",
      "Machine chest press",
    ],
  },
  {
    pattern: /chest\s*fly|pec\s*deck|cable\s*fly/,
    names: ["Dumbbell chest fly", "Cable chest fly", "Pec deck"],
  },
  {
    pattern: /overhead\s*press|shoulder\s*press|military\s*press/,
    names: [
      "Dumbbell shoulder press",
      "Barbell overhead press",
      "Machine shoulder press",
    ],
  },
  {
    pattern: /lateral\s*raise|side\s*raise/,
    names: [
      "Dumbbell lateral raise",
      "Cable lateral raise",
      "Machine lateral raise",
    ],
  },
  {
    pattern: /pull\s*down|pull\s*up|chin\s*up/,
    names: ["Lat pulldown", "Assisted pull-up", "Neutral grip pulldown"],
  },
  {
    pattern: /row/,
    names: ["Seated cable row", "Dumbbell row", "Chest supported row"],
  },
  {
    pattern: /squat|leg\s*press|lunge|step\s*up/,
    names: ["Goblet squat", "Leg press", "Dumbbell split squat"],
  },
  {
    pattern: /deadlift|romanian|good\s*morning/,
    names: [
      "Romanian deadlift",
      "Dumbbell Romanian deadlift",
      "Cable pull-through",
    ],
  },
  {
    pattern: /leg\s*curl|hamstring\s*curl/,
    names: ["Seated leg curl", "Lying leg curl", "Standing leg curl"],
  },
  {
    pattern: /leg\s*extension/,
    names: ["Leg extension", "Single leg extension"],
  },
  {
    pattern: /hip\s*thrust|glute\s*bridge/,
    names: ["Hip thrust", "Glute bridge", "Machine hip thrust"],
  },
  {
    pattern: /calf/,
    names: ["Standing calf raise", "Seated calf raise", "Leg press calf raise"],
  },
  {
    pattern: /tricep|push\s*down|skull\s*crusher/,
    names: [
      "Cable triceps pushdown",
      "Dumbbell triceps extension",
      "Skull crusher",
    ],
  },
  {
    pattern: /reverse wrist curl|wrist extension/,
    names: ["Reverse wrist curl", "Barbell reverse wrist curl"],
  },
  {
    pattern: /wrist curl|wrist flexion/,
    names: ["Wrist curl", "Dumbbell wrist curl"],
  },
  {
    pattern: /curl|bicep/,
    names: ["Dumbbell curl", "Cable curl", "Barbell curl"],
  },
  {
    pattern: /crunch|sit\s*up|plank|ab\s*wheel|leg\s*raise/,
    names: ["Cable crunch", "Reverse crunch", "Hanging knee raise"],
  },
];
export const normalizeExerciseName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\bdb\b/g, "dumbbell")
    .replace(/\bbb\b/g, "barbell")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const groupFor = (name: string) =>
  groups.find((group) => group.pattern.test(normalizeExerciseName(name)));
export function replacementOptions(
  data: Data,
  source: { exerciseId: string; name: string },
) {
  const group = groupFor(source.name);
  const seen = new Set([normalizeExerciseName(source.name)]);
  const options: { id?: string; name: string; suggested: boolean }[] = [];
  for (const exercise of data.exercises) {
    const key = normalizeExerciseName(exercise.name);
    if (exercise.id === source.exerciseId || seen.has(key)) continue;
    seen.add(key);
    options.push({
      ...exercise,
      suggested: !!group && groupFor(exercise.name) === group,
    });
  }
  for (const name of group?.names ?? []) {
    const key = normalizeExerciseName(name);
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({ name, suggested: true });
  }
  const used = new Set(
    data.sessions
      .filter((s) => s.status === "completed")
      .flatMap((s) =>
        s.exercises
          .filter((e) => !e.skipped && e.sets.some((set) => set.completedAt))
          .map((e) => e.exerciseId),
      ),
  );
  const assignments = (id: string | undefined, name: string) =>
    data.exercises.find((e) => e.id === id)?.muscles ?? identify(name) ?? [];
  const primary = assignments(source.exerciseId, source.name).filter(
    (m) => m.credit === 1,
  );
  const overlap = (e: (typeof options)[number]) =>
    assignments(e.id, e.name).filter(
      (m) => m.credit === 1 && primary.some((s) => s.muscle === m.muscle),
    ).length;
  const score = (e: (typeof options)[number]) =>
    (e.suggested ? 100 : 0) + overlap(e) * 5 + (e.id && used.has(e.id) ? 1 : 0);
  const ranked = options.sort(
    (a, b) => score(b) - score(a) || a.name.localeCompare(b.name),
  );
  return ranked.map((e) => ({
    ...e,
    suggested: e.suggested || overlap(e) > 0,
  }));
}
