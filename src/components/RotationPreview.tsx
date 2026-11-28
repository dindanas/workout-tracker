import { useState } from "react";
import type { Data, Routine } from "../domain/model";
import { muscles, type Muscle } from "../domain/muscles";
import type { Action } from "../domain/transitions";

export function RotationPreview({
  data,
  routine,
  act,
}: {
  data: Data;
  routine: Routine;
  act: (a: Action) => boolean;
}) {
  const rotation = data.routines.filter((r) =>
    ["Push 1", "Push 2", "Pull 1", "Pull 2", "Legs"].includes(r.name),
  );
  const [itemId, setItemId] = useState("");
  const [replacementId, setReplacementId] = useState("");
  const item = routine.items.find((i) => i.id === itemId) ?? routine.items[0];
  const replacement = data.exercises.find((e) => e.id === replacementId);
  if (!item || !rotation.includes(routine)) return null;
  const original = data.exercises.find((e) => e.id === item.exerciseId)!;
  const swap =
    replacement && replacement.id !== original.id ? replacement : null;
  const totals = new Map<Muscle, number>();
  let unknown = 0;
  for (const r of rotation)
    for (const i of r.items) {
      const mapping = data.exercises.find(
        (e) => e.id === i.exerciseId,
      )?.muscles;
      if (!mapping) unknown += i.defaultSets;
      for (const m of mapping ?? [])
        totals.set(
          m.muscle,
          (totals.get(m.muscle) ?? 0) + m.credit * i.defaultSets,
        );
    }
  const credit = (exercise: typeof original, m: Muscle) =>
    exercise.muscles?.find((x) => x.muscle === m)?.credit ?? 0;
  return (
    <details className="card">
      <summary>Preview a routine swap</summary>
      <p>
        Estimated effective sets per {rotation.length}-workout rotation,
        assuming each routine is performed once.
      </p>
      <label>
        Exercise to replace
        <select
          value={item.id}
          onChange={(e) => {
            setItemId(e.target.value);
            setReplacementId("");
          }}
        >
          {routine.items.map((i) => (
            <option key={i.id} value={i.id}>
              {data.exercises.find((e) => e.id === i.exerciseId)?.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Compare replacement
        <select
          value={swap?.id ?? ""}
          onChange={(e) => setReplacementId(e.target.value)}
        >
          <option value="">Choose an exercise</option>
          {data.exercises
            .filter((e) => e.id !== original.id)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
        </select>
      </label>
      {swap && (
        <>
          <p>
            {item.defaultSets} planned sets · {original.name} → {swap.name}
          </p>
          {unknown > 0 && (
            <p>{unknown} planned sets have unknown muscle assignments.</p>
          )}
          {!original.muscles || !swap.muscles ? (
            <p>Classify both exercises to compare their volume.</p>
          ) : (
            <ul>
              {muscles
                .filter((m) => credit(original, m) || credit(swap, m))
                .map((m) => {
                  const before = totals.get(m) ?? 0;
                  return (
                    <li key={m}>
                      {m} · {before} →{" "}
                      {before +
                        item.defaultSets *
                          (credit(swap, m) - credit(original, m))}
                    </li>
                  );
                })}
            </ul>
          )}
          <button
            onClick={() => {
              act({
                type: "edit-routine",
                id: routine.id,
                change: (r) => {
                  const index = r.items.findIndex((i) => i.id === item.id);
                  r.items[index] = {
                    id: item.id,
                    exerciseId: swap.id,
                    defaultSets: item.defaultSets,
                    measure: swap.measure,
                    perSide: swap.perSide,
                  };
                },
              });
              setReplacementId("");
            }}
          >
            Apply swap to future workouts
          </button>
        </>
      )}
    </details>
  );
}
