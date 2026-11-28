import { identify, type Mapping, type Muscle } from "./muscles";
import {
  blankSet,
  dataSchema,
  defaultSetsSchema,
  setError,
  type Data,
  type Session,
} from "./model";
import { activeSession, completedSets, previousPerformance } from "./selectors";
export type Action =
  | { type: "mapping"; id: string; muscles: Mapping; history?: boolean }
  | { type: "target"; muscle: Muscle; value: number | null }
  | { type: "start"; routineId?: string; repeatId?: string; day?: string }
  | { type: "session"; id: string; change: (s: Session) => void }
  | {
      type: "complete";
      sessionId: string;
      exerciseId: string;
      setId: string;
      now?: string;
    }
  | { type: "finish"; id: string }
  | { type: "discard"; id: string }
  | { type: "correct"; id: string }
  | { type: "cancel-correction" }
  | { type: "delete-session"; id: string }
  | { type: "routine"; id?: string; name: string }
  | { type: "duplicate-routine"; id: string }
  | { type: "delete-routine"; id: string }
  | {
      type: "edit-routine";
      id: string;
      change: (r: Data["routines"][number]) => void;
    }
  | { type: "routine-item"; routineId: string; itemId: string; count: number }
  | {
      type: "add-exercise";
      target: "routine" | "session";
      targetId: string;
      exerciseId?: string;
      name?: string;
    }
  | {
      type: "replace-exercise";
      sessionId: string;
      sessionExerciseId: string;
      exerciseId?: string;
      name?: string;
    }
  | { type: "add-set"; sessionId: string; sessionExerciseId: string }
  | { type: "rename-exercise"; id: string; name: string }
  | { type: "rest"; seconds: number | null }
  | { type: "settings"; restSeconds: number };
const validName = (name: string) => {
  const clean = name.trim();
  if (!clean || clean.length > 120)
    throw new Error("Use a name from 1 to 120 characters.");
  return clean;
};
export type TransitionContext = { now: string; day: string; seed: string };
// Time and entropy are supplied by the state owner; identical inputs produce identical output.
export function transition(
  current: Data,
  action: Action,
  context: TransitionContext,
): Data {
  let sequence = 0;
  const uid = () => `${context.seed}-${++sequence}`;
  const blank = () => blankSet(uid());
  const data = structuredClone(current);
  const session = (id: string) => {
    const s =
      data.correction?.draft.id === id
        ? data.correction.draft
        : data.sessions.find((s) => s.id === id && s.status === "active");
    if (!s) throw new Error("This workout is no longer editable.");
    return s;
  };
  switch (action.type) {
    case "target":
      if (action.value === null) delete data.settings.targets[action.muscle];
      else data.settings.targets[action.muscle] = action.value;
      break;
    case "mapping": {
      const exercise = data.exercises.find((e) => e.id === action.id);
      if (!exercise) throw new Error("Exercise not found");
      exercise.muscles = action.muscles;
      if (action.history) {
        if (data.correction)
          throw new Error(
            "Save or cancel your correction before recalculating history.",
          );
        data.sessions
          .filter((s) => s.status === "completed")
          .forEach((s) =>
            s.exercises
              .filter((e) => e.exerciseId === action.id)
              .forEach((e) => {
                e.muscles = structuredClone(action.muscles);
              }),
          );
      }
      break;
    }
    case "start": {
      if (activeSession(data))
        throw new Error("Resume or discard your active workout first.");
      const routine = data.routines.find((r) => r.id === action.routineId);
      const repeat = data.sessions.find(
        (s) => s.id === action.repeatId && s.status === "completed",
      );
      if ((action.routineId && !routine) || (action.repeatId && !repeat))
        throw new Error("Workout source no longer exists.");
      const exercises = routine
        ? routine.items.map((item) => {
            const exercise = data.exercises.find(
              (e) => e.id === item.exerciseId,
            )!;
            const measure = item.measure ?? exercise.measure;
            const perSide = item.perSide ?? exercise.perSide;
            return {
              id: uid(),
              exerciseId: exercise.id,
              routineItemId: item.id,
              name: exercise.name,
              muscles: structuredClone(exercise.muscles),
              ...(measure ? { measure } : {}),
              ...(perSide !== undefined ? { perSide } : {}),
              ...(item.targetReps ? { targetReps: item.targetReps } : {}),
              skipped: false,
              sets: Array.from({ length: item.defaultSets }, blank),
            };
          })
        : repeat
          ? repeat.exercises
              .filter((e) => !e.skipped)
              .map((e) => ({
                ...e,
                muscles: structuredClone(
                  data.exercises.find((x) => x.id === e.exerciseId)!.muscles,
                ),
                id: uid(),
                routineItemId: null,
                sets: Array.from({ length: Math.max(3, e.sets.length) }, blank),
              }))
          : [];
      const started: Session = {
        id: uid(),
        name: routine?.name ?? repeat?.name ?? "Empty workout",
        routineId:
          routine?.id ??
          (data.routines.some((r) => r.id === repeat?.routineId)
            ? repeat!.routineId
            : null),
        day: action.day ?? context.day,
        startedAt: context.now,
        finishedAt: null,
        status: "active",
        exercises,
      };
      for (const exercise of started.exercises) {
        const previous = previousPerformance(
          data,
          exercise.exerciseId,
          started,
        );
        exercise.sets = exercise.sets.map((set, index) =>
          blankSet(
            set.id,
            previous?.sets[index] ??
              (exercise.targetReps
                ? { weight: "", reps: String(exercise.targetReps) }
                : undefined),
          ),
        );
      }
      data.sessions.push(started);
      break;
    }
    case "session": {
      const draft = session(action.id);
      const oldDay = draft.day;
      action.change(draft);
      if (oldDay !== draft.day) {
        for (const exercise of draft.exercises) {
          const prior = previousPerformance(data, exercise.exerciseId, draft);
          const old = previousPerformance(data, exercise.exerciseId, {
            ...draft,
            day: oldDay,
          });
          exercise.sets.forEach((set, index) => {
            if (set.completedAt) return;
            const previous = prior?.sets[index];
            for (const field of ["weight", "reps"] as const) {
              const flag =
                field === "weight" ? "weightSuggested" : "repsSuggested";
              if (
                set[flag] ??
                (!set[field] || set[field] === old?.sets[index]?.[field])
              ) {
                set[field] =
                  previous?.[field] ??
                  (field === "reps" && exercise.targetReps
                    ? String(exercise.targetReps)
                    : "");
                set[flag] = true;
              }
            }
          });
        }
      }
      break;
    }
    case "complete": {
      const s = session(action.sessionId);
      const e = s.exercises.find((e) => e.id === action.exerciseId)!;
      const set = e.sets.find((set) => set.id === action.setId)!;
      if (e.skipped) throw new Error("Unskip this exercise first.");
      if (set.completedAt) {
        set.completedAt = null;
        data.timer = null;
      } else {
        const error = setError(set);
        if (error)
          throw new Error(
            e.measure === "seconds" && error.includes("reps")
              ? "Enter whole seconds from 1 to 1,000."
              : error,
          );
        set.weight = String(Number(set.weight.trim().replace(",", ".")));
        set.reps = String(Number(set.reps));
        if (set.weightSuggested !== undefined) set.weightSuggested = false;
        if (set.repsSuggested !== undefined) set.repsSuggested = false;
        set.completedAt = action.now ?? context.now;
        if (!data.correction || data.correction.draft.id !== s.id)
          data.timer = {
            sessionId: s.id,
            endAt: new Date(
              Date.parse(action.now ?? context.now) +
                data.settings.restSeconds * 1000,
            ).toISOString(),
          };
      }
      break;
    }
    case "finish": {
      const s = session(action.id);
      if (!completedSets(s).length)
        throw new Error(
          "Complete at least one valid set, or discard this workout.",
        );
      s.exercises.forEach((e) => {
        e.sets = e.skipped ? [] : e.sets.filter((set) => set.completedAt);
      });
      s.exercises = s.exercises.filter((e) => e.skipped || e.sets.length);
      s.status = "completed";
      s.finishedAt =
        data.correction?.originalId === s.id
          ? data.sessions.find((item) => item.id === s.id)!.finishedAt
          : context.now;
      if (data.correction?.originalId === s.id) {
        data.sessions = data.sessions.map((item) =>
          item.id === s.id ? s : item,
        );
        data.correction = null;
      }
      if (data.timer?.sessionId === s.id) data.timer = null;
      break;
    }
    case "discard":
      data.sessions = data.sessions.filter(
        (s) => s.id !== action.id || s.status === "completed",
      );
      if (data.timer?.sessionId === action.id) data.timer = null;
      break;
    case "delete-session":
      data.sessions = data.sessions.filter((s) => s.id !== action.id);
      if (data.correction?.originalId === action.id) data.correction = null;
      break;
    case "correct": {
      if (data.correction)
        throw new Error(
          "Save or cancel the existing history correction first.",
        );
      const original = data.sessions.find(
        (s) => s.id === action.id && s.status === "completed",
      );
      if (!original) throw new Error("Workout not found.");
      data.correction = {
        originalId: original.id,
        draft: { ...original, status: "active", finishedAt: null },
      };
      break;
    }
    case "cancel-correction":
      data.correction = null;
      break;
    case "routine": {
      const name = validName(action.name);
      if (action.id) data.routines.find((r) => r.id === action.id)!.name = name;
      else data.routines.push({ id: uid(), name, items: [] });
      break;
    }
    case "duplicate-routine": {
      const r = data.routines.find((r) => r.id === action.id)!;
      data.routines.push({
        ...r,
        id: uid(),
        name: `${r.name.slice(0, 113)} (copy)`,
        items: r.items.map((item) => ({ ...item, id: uid() })),
      });
      break;
    }
    case "delete-routine":
      data.routines = data.routines.filter((r) => r.id !== action.id);
      break;
    case "edit-routine":
      action.change(data.routines.find((r) => r.id === action.id)!);
      break;
    case "routine-item":
      data.routines
        .find((r) => r.id === action.routineId)!
        .items.find((item) => item.id === action.itemId)!.defaultSets =
        defaultSetsSchema.parse(action.count);
      break;
    case "rename-exercise":
      data.exercises.find((e) => e.id === action.id)!.name = validName(
        action.name,
      );
      break;
    case "add-set": {
      const target = session(action.sessionId);
      const exercise = target.exercises.find(
        (e) => e.id === action.sessionExerciseId,
      );
      if (!exercise) throw new Error("Exercise no longer exists.");
      if (exercise.sets.length >= 100)
        throw new Error("Maximum 100 sets per exercise.");
      const previous = previousPerformance(data, exercise.exerciseId, target);
      exercise.sets.push(blankSet(uid(), previous?.sets[exercise.sets.length]));
      break;
    }
    case "replace-exercise": {
      const target = session(action.sessionId);
      const index = target.exercises.findIndex(
        (e) => e.id === action.sessionExerciseId,
      );
      if (index < 0) throw new Error("Exercise no longer exists.");
      let replacement = data.exercises.find((e) => e.id === action.exerciseId);
      if (!replacement) {
        if (action.exerciseId) throw new Error("Unknown exercise.");
        const name = validName(action.name ?? "");
        replacement = data.exercises.find(
          (e) => e.name.toLowerCase() === name.toLowerCase(),
        );
        if (!replacement) {
          replacement = { id: uid(), name, muscles: identify(name) };
          data.exercises.push(replacement);
        }
      }
      if (replacement.id === target.exercises[index].exerciseId) break;
      const previous = previousPerformance(data, replacement.id, target);
      target.exercises[index] = {
        id: uid(),
        exerciseId: replacement.id,
        routineItemId: null,
        name: replacement.name,
        muscles: structuredClone(replacement.muscles),
        measure: replacement.measure,
        perSide: replacement.perSide,
        skipped: false,
        sets: Array.from(
          { length: Math.max(3, target.exercises[index].sets.length) },
          (_, si) => blankSet(uid(), previous?.sets[si]),
        ),
      };
      if (data.timer?.sessionId === target.id) data.timer = null;
      break;
    }
    case "add-exercise": {
      let exercise = data.exercises.find((e) => e.id === action.exerciseId);
      if (!exercise) {
        if (action.exerciseId) throw new Error("Unknown exercise.");
        exercise = {
          id: uid(),
          name: validName(action.name ?? ""),
          muscles: identify(action.name ?? ""),
        };
        data.exercises.push(exercise);
      }
      if (action.target === "routine")
        data.routines
          .find((r) => r.id === action.targetId)!
          .items.push({ id: uid(), exerciseId: exercise.id, defaultSets: 3 });
      else {
        const target = session(action.targetId);
        const previous = previousPerformance(data, exercise.id, target);
        target.exercises.push({
          id: uid(),
          exerciseId: exercise.id,
          routineItemId: null,
          name: exercise.name,
          muscles: structuredClone(exercise.muscles),
          measure: exercise.measure,
          perSide: exercise.perSide,
          skipped: false,
          sets: Array.from({ length: 3 }, (_, index) =>
            blankSet(uid(), previous?.sets[index]),
          ),
        });
      }
      break;
    }
    case "settings":
      data.settings.restSeconds = action.restSeconds;
      break;
    case "rest": {
      const s = activeSession(data);
      data.timer =
        action.seconds === null || !s
          ? null
          : {
              sessionId: s.id,
              endAt: new Date(
                Date.parse(context.now) +
                  Math.max(0, Math.min(3600, action.seconds)) * 1000,
              ).toISOString(),
            };
      break;
    }
  }
  return dataSchema.parse(data);
}
export function move<T>(items: T[], index: number, offset: number) {
  const to = index + offset;
  if (to < 0 || to >= items.length) return;
  [items[index], items[to]] = [items[to], items[index]];
}
