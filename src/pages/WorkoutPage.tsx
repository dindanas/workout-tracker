import { VolumeOverview } from "../components/Insights";
import { shiftDay } from "../domain/analytics";
import { useState } from "react";
import { localDay, type Data } from "../domain/model";
import { lastRoutineSession } from "../domain/program";
import { displayDay } from "../domain/selectors";
import { activeSession } from "../domain/selectors";
import type { Action } from "../domain/transitions";
import { Header } from "../components/Controls";
import { SessionEditor } from "../components/SessionEditor";
export function WorkoutPage({
  data,
  act,
  undo,
  canUndo,
}: {
  data: Data;
  act: (a: Action) => boolean;
  undo: () => void;
  canUndo: boolean;
}) {
  const active = activeSession(data);
  const [day, setDay] = useState(localDay());
  const dates = new Map(
    data.routines.map((r) => [r.id, lastRoutineSession(data, r.id)?.day]),
  );
  const nextNames = ["Push", "Pull"].flatMap((name) => {
    const pair = data.routines.filter(
      (r) => r.name === name + " 1" || r.name === name + " 2",
    );
    if (pair.length !== 2) return [];
    pair.sort(
      (a, b) =>
        (dates.get(a.id) ?? "").localeCompare(dates.get(b.id) ?? "") ||
        a.name.localeCompare(b.name),
    );
    return [pair[0].name];
  });
  const days = new Set(
    data.sessions.filter((s) => s.status === "completed").map((s) => s.day),
  );
  const recent = Array.from({ length: 28 }, (_, i) =>
    shiftDay(localDay(), i - 27),
  );
  return (
    <section className="page">
      <Header
        title={active ? "Your workout" : "Ready when you are."}
        detail={
          active
            ? "One set at a time."
            : "A little stronger, one session at a time."
        }
      />

      {active ? (
        <SessionEditor
          key={active.id}
          data={data}
          session={active}
          act={act}
          undo={undo}
          canUndo={canUndo}
        />
      ) : (
        <>
          <label className="date-field">
            Workout day
            <input
              type="date"
              required
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <div className="routine-grid rotation-grid">
            {data.routines.map((r) => (
              <article className="routine-card" key={r.id}>
                <h2>{r.name}</h2>
                <p className="last-workout">
                  {dates.get(r.id)
                    ? "Last completed · " + displayDay(dates.get(r.id)!)
                    : "Not yet performed"}
                </p>
                {nextNames.includes(r.name) && (
                  <strong>Next {r.name.split(" ")[0].toLowerCase()}</strong>
                )}
                <button
                  className="primary"
                  onClick={() => act({ type: "start", routineId: r.id, day })}
                >
                  Start {r.name}
                </button>
              </article>
            ))}
          </div>
          <button
            className="empty-start"
            onClick={() => act({ type: "start", day })}
          >
            <span>+ Start empty</span>
            <small>Build your workout as you go</small>
          </button>
          <section className="card">
            <h2>Last four weeks</h2>
            <p>
              {recent.filter((d) => days.has(d)).length} training days ·{" "}
              {displayDay(recent[0])} – {displayDay(recent[27])}
            </p>
            <div className="training-days">
              {recent.map((d) => (
                <span
                  key={d}
                  className={days.has(d) ? "trained" : ""}
                  title={
                    displayDay(d) + (days.has(d) ? " · trained" : " · rest")
                  }
                  aria-label={
                    displayDay(d) + (days.has(d) ? " · trained" : " · rest")
                  }
                >
                  {Number(d.slice(-2))}
                </span>
              ))}
            </div>
          </section>
        </>
      )}
      <VolumeOverview data={data} act={act} compact />
    </section>
  );
}
