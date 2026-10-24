import type { Data, Session } from "./model";
export const compareSessions = (a: Session, b: Session) =>
  b.day.localeCompare(a.day) ||
  b.startedAt.localeCompare(a.startedAt) ||
  b.id.localeCompare(a.id);
export const history = (data: Data) =>
  data.sessions.filter((s) => s.status === "completed").sort(compareSessions);
export const activeSession = (data: Data) =>
  data.sessions.find((s) => s.status === "active");
export const completedSets = (s: Session) =>
  s.exercises.flatMap((e) =>
    e.skipped ? [] : e.sets.filter((set) => set.completedAt),
  );
export function previousPerformance(
  data: Data,
  exerciseId: string,
  before?: Session,
) {
  for (const session of history(data)) {
    if (
      before &&
      (session.id === before.id || compareSessions(session, before) <= 0)
    )
      continue;
    const sets = session.exercises
      .filter((e) => e.exerciseId === exerciseId && !e.skipped)
      .flatMap((e) => e.sets.filter((set) => set.completedAt));
    if (sets.length) return { session, sets };
  }
  return null;
}
export const unfinishedCount = (s: Session) =>
  s.exercises.reduce(
    (n, e) =>
      n + (e.skipped ? 0 : e.sets.filter((set) => !set.completedAt).length),
    0,
  );
export function displayDay(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
