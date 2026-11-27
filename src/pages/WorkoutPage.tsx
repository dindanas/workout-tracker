import { VolumeOverview } from "../components/Insights";
import { Icon } from "../components/Icon";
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
      <VolumeOverview data={data} act={act} compact />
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
          <div className="start-intro">
            <span className="big-mark" aria-hidden="true">
              <Icon name="arrow" />
            </span>
            <div>
              <p className="eyebrow">TODAY’S WORK</p>
              <h2>Choose a starting point</h2>
              <p>Your previous numbers will be beside every set.</p>
            </div>
          </div>
          <label className="date-field">
            Workout day
            <input
              type="date"
              required
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <div className="routine-grid">
            {data.routines.map((r, index) => (
              <article className="routine-card" key={r.id}>
                <div className="routine-number">
                  {String(index + 1).padStart(2, "0")}
                  <span aria-hidden="true">
                    <Icon name="arrow" />
                  </span>
                </div>
                <h2>{r.name}</h2>
                <p className="last-workout">
                  {lastRoutineSession(data, r.id)
                    ? `Last completed · ${displayDay(lastRoutineSession(data, r.id)!.day)}`
                    : "Not yet performed"}
                </p>
                <p>
                  {r.items
                    .map(
                      (item) =>
                        data.exercises.find((e) => e.id === item.exerciseId)!
                          .name,
                    )
                    .join(" · ") || "Make it yours in Routines"}
                </p>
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
          <p className="fine-print">
            No fake history. Your log starts with your first completed workout.
          </p>
        </>
      )}
    </section>
  );
}
