import { localDay, type Data } from "./model";
import { muscles, type Muscle } from "./muscles";
import { history } from "./selectors";
export function shiftDay(day: string, days: number) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDay(d);
}
export function period(day: string, rolling = false) {
  const weekday = new Date(`${day}T12:00:00`).getDay();
  const start = shiftDay(day, rolling ? -6 : -((weekday + 6) % 7));
  return { start, end: rolling ? day : shiftDay(start, 6) };
}
export function volume(
  data: Data,
  start: string,
  end: string,
  includeActive = true,
) {
  const rows = muscles.map((muscle) => ({
    muscle,
    direct: 0,
    indirect: 0,
    total: 0,
    sources: [] as {
      sessionId: string;
      exerciseId: string;
      name: string;
      day: string;
      sets: number;
      credit: number;
    }[],
  }));
  let unclassified = 0;
  for (const s of data.sessions) {
    if (
      s.day < start ||
      s.day > end ||
      (!includeActive && s.status !== "completed")
    )
      continue;
    for (const e of s.exercises) {
      if (e.skipped) continue;
      const sets = e.sets.filter((x) => x.completedAt).length;
      if (!sets) continue;
      if (e.muscles === null) {
        unclassified += sets;
        continue;
      }
      for (const mapping of e.muscles) {
        const row = rows.find((r) => r.muscle === mapping.muscle)!;
        row[mapping.credit === 1 ? "direct" : "indirect"] +=
          sets * mapping.credit;
        row.total += sets * mapping.credit;
        row.sources.push({
          sessionId: s.id,
          exerciseId: e.exerciseId,
          name: e.name,
          day: s.day,
          sets,
          credit: mapping.credit,
        });
      }
    }
  }
  return { rows, unclassified };
}
export function progression(
  data: Data,
  exerciseId: string,
  since = "0000-01-01",
) {
  return history(data)
    .filter((s) => s.day >= since)
    .reverse()
    .flatMap((s) => {
      const sets = s.exercises
        .filter((e) => e.exerciseId === exerciseId && !e.skipped)
        .flatMap((e) => e.sets.filter((x) => x.completedAt))
        .map((x) => ({ weight: Number(x.weight), reps: Number(x.reps) }));
      if (!sets.length) return [];
      const best = [...sets].sort(
        (a, b) => b.weight - a.weight || b.reps - a.reps,
      )[0];
      return [
        {
          day: s.day,
          id: s.id,
          measure:
            s.exercises.find((e) => e.exerciseId === exerciseId)?.measure ??
            "reps",
          ...best,
          setCount: sets.length,
          totalReps: sets.reduce((n, set) => n + set.reps, 0),
          loadVolume: sets.reduce((n, set) => n + set.weight * set.reps, 0),
          sets,
        },
      ];
    });
}
export function weeklyHistory(
  data: Data,
  muscle: Muscle,
  day: string,
  weeks: number,
) {
  const current = period(day).start;
  return Array.from({ length: weeks }, (_, i) => {
    const start = shiftDay(current, (i - weeks + 1) * 7);
    return {
      day: start,
      ...volume(data, start, shiftDay(start, 6)).rows.find(
        (r) => r.muscle === muscle,
      )!,
    };
  });
}
