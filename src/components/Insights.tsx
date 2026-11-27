import { useState } from "react";
import { localDay, type Data } from "../domain/model";
import {
  period,
  volume,
  weeklyHistory,
  progression,
  shiftDay,
} from "../domain/analytics";
import { muscles, type Muscle, type Mapping } from "../domain/muscles";
import type { Action } from "../domain/transitions";
import { Confirm, Dialog } from "./Controls";

function Chart({
  points,
  label,
}: {
  points: { label: string; value: number }[];
  label: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.value));
  if (!points.length) return <p>No completed sessions in this range.</p>;
  return (
    <div className="trend">
      <p>{label}</p>
      <div className="trend-scroll">
        <div
          className="trend-bars"
          style={{ minWidth: Math.max(240, points.length * 44) }}
        >
          {points.map((p, i) => (
            <button
              key={i}
              aria-label={p.label}
              aria-pressed={selected === i}
              onClick={() => setSelected(i)}
              style={{
                background: `linear-gradient(to top, #25473d ${(100 * p.value) / max}%, transparent ${(100 * p.value) / max}%)`,
              }}
            >
              <span>{p.value}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="fine-print">
        {selected !== null && points[selected]
          ? points[selected].label
          : "Oldest → newest. Tap a bar for exact values. Swipe to see more."}
      </p>
      <details>
        <summary>All chart values</summary>
        <ul>
          {points.map((p, i) => (
            <li key={i}>{p.label}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
export function VolumeOverview({
  data,
  act,
  compact = false,
}: {
  data: Data;
  act: (a: Action) => boolean;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(!compact);
  const [rolling, setRolling] = useState(false);
  const [day, setDay] = useState(localDay());
  const [muscle, setMuscle] = useState<Muscle>("Chest");
  const [weeks, setWeeks] = useState(12);
  const [target, setTarget] = useState(
    data.settings.targets.Chest?.toString() ?? "",
  );
  const range = period(day, rolling),
    result = volume(data, range.start, range.end);
  const row = result.rows.find((r) => r.muscle === muscle)!;
  return (
    <section className="card insights" aria-label="Muscle volume">
      <h2>{compact ? "This week" : "Muscle volume"}</h2>
      <p>
        {range.start} – {range.end} · Completed sets, including active work
      </p>
      {compact && !expanded && (
        <p>
          {result.rows
            .filter((r) => r.total > 0)
            .map((r) => `${r.muscle} ${r.total}`)
            .join(" · ") || "No completed sets this week yet."}
        </p>
      )}
      {compact && (
        <button onClick={() => setExpanded(!expanded)}>
          {expanded ? "Hide volume details" : "View muscle volume"}
        </button>
      )}
      {expanded && (
        <>
          <div className="actions">
            <label>
              Period
              <select
                value={rolling ? "rolling" : "week"}
                onChange={(e) => setRolling(e.target.value === "rolling")}
              >
                <option value="week">Calendar week</option>
                <option value="rolling">Rolling seven days</option>
              </select>
            </label>
            <label>
              Reference date
              <input
                type="date"
                value={day}
                onChange={(e) => e.target.value && setDay(e.target.value)}
              />
            </label>
          </div>
          <p className="fine-print">
            Direct sets + indirect credits (usually half a set). Practical
            estimates, not exact measures of muscle growth.
          </p>
          {result.unclassified > 0 && (
            <p>
              {result.unclassified} completed sets need muscle classification.
              Review exercise assignments in Routines → Exercise library.
            </p>
          )}
          <div className="volume-rows">
            {result.rows.map((r) => (
              <button
                className="volume-row"
                key={r.muscle}
                onClick={() => {
                  setMuscle(r.muscle);
                  setTarget(data.settings.targets[r.muscle]?.toString() ?? "");
                }}
                aria-pressed={muscle === r.muscle}
              >
                <span>
                  {r.muscle}
                  <strong>{r.total}</strong>
                </span>
                <span className="volume-track">
                  <span
                    className="volume-direct"
                    style={{
                      width: `${(100 * r.direct) / Math.max(1, ...result.rows.map((x) => x.total))}%`,
                    }}
                  />
                  <span
                    className="volume-indirect"
                    style={{
                      width: `${(100 * r.indirect) / Math.max(1, ...result.rows.map((x) => x.total))}%`,
                    }}
                  />
                </span>
                <small>
                  {r.direct} direct + {r.indirect} indirect
                  {data.settings.targets[r.muscle]
                    ? ` · chosen target ${data.settings.targets[r.muscle]}`
                    : ""}
                </small>
              </button>
            ))}
          </div>
          <h3>{muscle}: contributing exercises</h3>
          {!row.sources.length && <p>No completed sets in this period.</p>}
          <ul>
            {row.sources.map((s, i) => (
              <li key={i}>
                {s.day} · {s.name}: {s.sets} × {s.credit} = {s.sets * s.credit}
              </li>
            ))}
          </ul>
          <details>
            <summary>Optional target for {muscle}</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act({
                  type: "target",
                  muscle,
                  value: target ? Number(target) : null,
                });
              }}
            >
              <label>
                Weekly effective sets (blank for no target)
                <input
                  type="number"
                  min="0.5"
                  max="100"
                  step="0.5"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
              </label>
              <button>Save target</button>
            </form>
          </details>
          <label>
            Weekly history
            <select
              value={weeks}
              onChange={(e) => setWeeks(Number(e.target.value))}
            >
              <option value={12}>12 weeks</option>
              <option value={26}>26 weeks</option>
              <option value={52}>52 weeks</option>
            </select>
          </label>
          <Chart
            key={`${muscle}-${weeks}-${day}`}
            label={`${muscle} · effective sets per calendar week (latest week may be partial)`}
            points={weeklyHistory(data, muscle, day, weeks).map((r) => ({
              value: r.total,
              label: `${r.day}: ${r.direct} direct + ${r.indirect} indirect = ${r.total}`,
            }))}
          />
        </>
      )}
    </section>
  );
}
export function ExerciseTrend({
  data,
  exerciseId,
}: {
  data: Data;
  exerciseId: string;
}) {
  const [days, setDays] = useState(90);
  const points = progression(
    data,
    exerciseId,
    days ? shiftDay(localDay(), -days) : undefined,
  );
  const unit =
    data.exercises.find((e) => e.id === exerciseId)?.measure === "seconds"
      ? "seconds"
      : "reps";
  return (
    <section className="card">
      <h2>Exercise progression</h2>
      <label>
        Time range
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
          <option value={0}>All history</option>
        </select>
      </label>
      <p>
        Heaviest completed set per session; ties use the highest {unit}. More
        weight with fewer {unit} is not automatically improvement.
      </p>
      <Chart
        key={`${exerciseId}-${days}`}
        label="Heaviest set · kg"
        points={points.map((p) => ({
          value: p.weight,
          label: `${p.day}: ${p.weight} kg × ${p.reps} ${p.measure}`,
        }))}
      />
      <Chart
        key={`reps-${exerciseId}-${days}`}
        label={`${unit === "seconds" ? "Seconds" : "Reps"} at that session’s heaviest weight`}
        points={points.map((p) => ({
          value: p.reps,
          label: `${p.day}: ${p.reps} ${p.measure} at ${p.weight} kg`,
        }))}
      />
      <details>
        <summary>All completed sets by session</summary>
        {points.map((p) => (
          <p key={p.id}>
            {p.day}:{" "}
            {p.sets
              .map((s) => `${s.weight} kg × ${s.reps} ${p.measure}`)
              .join(" · ")}
          </p>
        ))}
      </details>
    </section>
  );
}
export function ExerciseLibrary({
  data,
  act,
}: {
  data: Data;
  act: (a: Action) => boolean;
}) {
  const [query, setQuery] = useState("");
  const [id, setId] = useState("");
  const [mapping, setMapping] = useState<Mapping>(null);
  const [confirm, setConfirm] = useState(false);
  const exercise = data.exercises.find((e) => e.id === id);
  return (
    <details className="card exercise-library">
      <summary>Exercise library & muscle assignments</summary>
      <label>
        Search library
        <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="picker-list exercise-library-list">
        {[...data.exercises]
          .sort((a, b) => a.name.localeCompare(b.name))
          .filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
          .map((e) => (
            <button
              className="list-button"
              key={e.id}
              onClick={() => {
                setId(e.id);
                setMapping(structuredClone(e.muscles));
              }}
            >
              {e.name}
              {e.muscles === null ? " · Needs classification" : ""}
            </button>
          ))}
      </div>
      {exercise && (
        <Dialog
          title={`${exercise.name} · muscle assignments`}
          close={() => {
            setId("");
            setConfirm(false);
          }}
        >
          <p>
            <strong>Primary muscles:</strong>{" "}
            {(mapping ?? [])
              .filter((m) => m.credit === 1)
              .map((m) => m.muscle)
              .join(", ") || "None assigned"}
          </p>
          <p>
            <strong>Secondary muscles:</strong>{" "}
            {(mapping ?? [])
              .filter((m) => m.credit === 0.5)
              .map((m) => m.muscle)
              .join(", ") || "None"}
          </p>
          <details className="assignment-controls">
            <summary>Edit muscle contributions</summary>
            <p>
              Assignments apply to future workouts. Existing sessions keep their
              snapshots. Choose no contribution for muscles that only stabilise
              the movement.
            </p>
            <div className="mapping-grid">
              {muscles.map((m) => (
                <label key={m}>
                  {m}
                  <select
                    value={mapping?.find((x) => x.muscle === m)?.credit ?? 0}
                    onChange={(e) => {
                      const rest = (mapping ?? []).filter(
                        (x) => x.muscle !== m,
                      );
                      setMapping(
                        e.target.value === "0"
                          ? rest
                          : [
                              ...rest,
                              {
                                muscle: m,
                                credit: Number(e.target.value) as 1 | 0.5,
                              },
                            ],
                      );
                    }}
                  >
                    <option value={0}>None</option>
                    <option value={1}>Direct · 1</option>
                    <option value={0.5}>Indirect · 0.5</option>
                  </select>
                </label>
              ))}
            </div>
            <button
              onClick={() =>
                act({ type: "mapping", id, muscles: mapping ?? [] })
              }
            >
              Save future assignments
            </button>
            <button onClick={() => setConfirm(true)}>
              Recalculate completed history…
            </button>
          </details>
          <ExerciseTrend data={data} exerciseId={id} />
        </Dialog>
      )}
      {confirm && (
        <Confirm
          title="Recalculate historical assignments?"
          text="This replaces muscle assignments for this exercise ID in all completed workouts with the values shown above and updates its future defaults. Active workouts stay unchanged. Undo is available. Save or cancel any correction draft first."
          label="Recalculate history"
          close={() => setConfirm(false)}
          onConfirm={() => {
            if (
              act({
                type: "mapping",
                id,
                muscles: mapping ?? [],
                history: true,
              })
            )
              setId("");
          }}
        />
      )}
    </details>
  );
}
