import { useState } from "react";
import { displayDay } from "../domain/selectors";
import { localDay, type Data } from "../domain/model";
import {
  assistedExercise,
  matchingSets,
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
  points: { label: string; value: number; day?: string }[];
  label: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  if (!points.length) return <p>No completed sessions in this range.</p>;
  const max = Math.max(1, ...points.map((p) => p.value));
  const width = Math.max(280, points.length * 64);
  const x = (i: number) =>
    points.length === 1
      ? width / 2
      : 36 + (i * (width - 80)) / (points.length - 1);
  const y = (value: number) => 112 - (value / max) * 90;
  const showYear =
    new Set(points.map((p) => (p.day ?? p.label.slice(0, 10)).slice(0, 4)))
      .size > 1;
  const dateLabel = (p: (typeof points)[number]) => {
    const day = p.day ?? p.label.slice(0, 10);
    return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: showYear ? "2-digit" : undefined,
    });
  };
  return (
    <div className="trend">
      <p className="trend-label">{label}</p>
      <div className="trend-scroll">
        <div className="trend-canvas" style={{ width, minWidth: "100%" }}>
          <svg
            viewBox={`0 0 ${width} 132`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {[0, 0.5, 1].map((fraction) => (
              <g key={fraction}>
                <line
                  x1="28"
                  x2={width - 12}
                  y1={y(max * fraction)}
                  y2={y(max * fraction)}
                  stroke="var(--line)"
                  strokeWidth="1"
                />
                <text
                  x="2"
                  y={y(max * fraction) - 4}
                  fill="var(--muted)"
                  fontSize="10"
                >
                  {Number((max * fraction).toFixed(1))}
                </text>
              </g>
            ))}
            <polyline
              points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
              fill="none"
              stroke="var(--chart)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            {points.map((p, i) => (
              <circle
                key={i}
                cx={x(i)}
                cy={y(p.value)}
                r={selected === i ? 5 : 3.5}
                fill="var(--chart)"
              />
            ))}
          </svg>
          {points.map((p, i) => (
            <button
              className="trend-point"
              key={i}
              aria-label={p.label}
              aria-pressed={selected === i}
              onClick={() => setSelected(i)}
              style={{
                left: `calc(${(x(i) / width) * 100}% - 22px)`,
                top: y(p.value) - 22,
              }}
            />
          ))}
          {points.map((p, i) => (
            <span
              className="trend-date"
              aria-hidden="true"
              key={i}
              style={{ left: `${(x(i) / width) * 100}%` }}
            >
              {dateLabel(p)}
            </span>
          ))}
        </div>
      </div>
      <p className="fine-print" aria-live="polite">
        {selected !== null && points[selected]
          ? points[selected].label
          : "Oldest → newest. Tap a point for exact values; swipe for more dates."}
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
  const [days, setDays] = useState(0);
  const [metricKey, setMetricKey] = useState("weight");
  const points = progression(
    data,
    exerciseId,
    days ? shiftDay(localDay(), -days) : undefined,
  );
  const timed =
    data.exercises.find((e) => e.id === exerciseId)?.measure === "seconds";
  const assisted = assistedExercise(
    data.exercises.find((e) => e.id === exerciseId)?.name ?? "",
  );
  const unit = timed ? "seconds" : "reps";
  const metrics = [
    {
      key: "weight",
      name: assisted ? "Least assistance" : "Heaviest weight",
      unit: "kg",
      value: (p: (typeof points)[number]) => p.weight,
    },
    {
      key: "quantity",
      name: timed
        ? "Duration at that weight"
        : assisted
          ? "Reps at that assistance"
          : "Reps at that weight",
      unit,
      value: (p: (typeof points)[number]) => p.reps,
    },
    {
      key: "total",
      name: timed ? "Total duration" : "Total reps",
      unit,
      value: (p: (typeof points)[number]) => p.totalReps,
    },
    ...(!assisted && !timed && points.some((p) => p.weight > 0)
      ? [
          {
            key: "volume",
            name: "Load volume",
            unit: "kg × reps",
            value: (p: (typeof points)[number]) => p.loadVolume,
          },
        ]
      : []),
    {
      key: "sets",
      name: "Completed sets",
      unit: "sets",
      value: (p: (typeof points)[number]) => p.setCount,
    },
  ];
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];
  const latest = points.at(-1);
  const previous = points.at(-2);
  const matches =
    previous && latest ? matchingSets(previous.sets, latest.sets) : [];
  const format = (n: number) => Number(n.toFixed(1)).toLocaleString();
  return (
    <section className="card exercise-trend">
      <h2>Exercise progression</h2>
      <label>
        Time range
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={0}>All history</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
      </label>
      {!latest ? (
        <p>No completed sessions in this range.</p>
      ) : (
        <>
          <p className="fine-print">
            Latest workout · {displayDay(latest.day)}. Tap a metric to change
            the chart.
          </p>
          {previous && (
            <section aria-label="Matching set comparison">
              <h3>Compared with {displayDay(previous.day)}</h3>
              {matches.length === 0 && (
                <p>No matching weight in these two workouts.</p>
              )}
              {assisted &&
                latest.reps === previous.reps &&
                latest.weight !== previous.weight && (
                  <p>
                    {Math.abs(latest.weight - previous.weight)} kg{" "}
                    {latest.weight < previous.weight ? "less" : "more"}{" "}
                    assistance for {latest.reps} reps.
                  </p>
                )}
              {matches.map((m) => (
                <p key={m.weight}>
                  <strong>
                    {m.after === m.before
                      ? "Same " + unit
                      : (m.after > m.before ? "+" : "") +
                        (m.after - m.before) +
                        " " +
                        (Math.abs(m.after - m.before) === 1
                          ? timed
                            ? "second"
                            : "rep"
                          : unit)}
                  </strong>{" "}
                  across {m.count} matching {m.count === 1 ? "set" : "sets"} at{" "}
                  {m.weight} kg{assisted ? " assistance" : ""} · {m.before} →{" "}
                  {m.after}
                </p>
              ))}
            </section>
          )}
          <div
            className="progress-metrics"
            role="group"
            aria-label="Progression metrics"
          >
            {metrics.map((m) => {
              const change = previous
                ? m.value(latest) - m.value(previous)
                : null;
              return (
                <button
                  key={m.key}
                  aria-pressed={metric.key === m.key}
                  onClick={() => setMetricKey(m.key)}
                >
                  <span>{m.name}</span>
                  <strong>
                    {format(m.value(latest))} <small>{m.unit}</small>
                  </strong>
                  <small>
                    {change === null
                      ? "First recorded workout"
                      : change === 0
                        ? "Same as previous workout"
                        : `${change > 0 ? "+" : ""}${format(change)} ${m.unit} vs previous`}
                  </small>
                </button>
              );
            })}
          </div>
          <Chart
            key={`${exerciseId}-${days}-${metric.key}`}
            label={`${metric.name} · ${metric.unit}`}
            points={points.map((p) => ({
              day: p.day,
              value: metric.value(p),
              label:
                metric.key === "weight"
                  ? `${p.day}: ${p.weight} kg × ${p.reps} ${p.measure}`
                  : `${p.day}: ${format(metric.value(p))} ${metric.unit}`,
            }))}
          />
          <p className="fine-print">
            {assisted
              ? "Compare assistance at equal reps. Less assistance at the same bodyweight means more work."
              : timed
                ? "Compare load and duration together. Duration is recorded in seconds."
                : "Compare weight and reps together. Load volume is the sum of kg × reps across sets; extra sets can increase it without a heavier lift. Bodyweight is not included."}
          </p>
          <details>
            <summary>All completed sets by session</summary>
            {points.map((p) => (
              <div className="progress-session" key={p.id}>
                <h3>{displayDay(p.day)}</h3>
                <ol>
                  {p.sets.map((s, i) => (
                    <li key={i}>
                      {s.weight} kg × {s.reps} {p.measure}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </details>
        </>
      )}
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
