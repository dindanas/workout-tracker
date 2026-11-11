import { z } from "zod";
import { dataSchema, type Data } from "./model";
import { dataSchema as v2 } from "./legacyV2";
import { identify, library, normalizeName } from "./muscles";
export function migrate(raw: unknown): Data {
  if (
    typeof raw !== "object" ||
    !raw ||
    !("version" in raw) ||
    raw.version !== 2
  )
    return dataSchema.parse(raw);
  const old = v2.parse(raw);
  const exercises = old.exercises.map((e) => ({
    ...e,
    muscles: identify(e.name),
  }));
  const used = new Set([
    ...old.exercises.map((e) => e.id),
    ...old.routines.flatMap((r) => [r.id, ...r.items.map((i) => i.id)]),
    ...old.sessions.flatMap((s) => [
      s.id,
      ...s.exercises.flatMap((e) => [e.id, ...e.sets.map((x) => x.id)]),
    ]),
    ...(old.correction
      ? [
          old.correction.draft.id,
          ...old.correction.draft.exercises.flatMap((e) => [
            e.id,
            ...e.sets.map((s) => s.id),
          ]),
        ]
      : []),
  ]);
  library.forEach((e, i) => {
    if (
      exercises.length < 2000 &&
      !exercises.some((x) => normalizeName(x.name) === normalizeName(e.name))
    ) {
      let id = `library-${i}`;
      while (used.has(id)) id += "-new";
      used.add(id);
      exercises.push({ ...e, id });
    }
  });
  const session = (s: (typeof old.sessions)[number]) => ({
    ...s,
    exercises: s.exercises.map((e) => ({ ...e, muscles: identify(e.name) })),
  });
  return dataSchema.parse({
    ...old,
    version: 3,
    exercises,
    sessions: old.sessions.map(session),
    correction: old.correction
      ? { ...old.correction, draft: session(old.correction.draft) }
      : null,
    settings: { ...old.settings, targets: {} },
  });
}
export const compatibleDataSchema = z.unknown().transform((value, ctx) => {
  try {
    return migrate(value);
  } catch {
    ctx.addIssue({
      code: "custom",
      message: "Invalid or unsupported workout data",
    });
    return z.NEVER;
  }
});
