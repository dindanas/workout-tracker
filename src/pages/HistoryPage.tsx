import { VolumeOverview, ExerciseTrend } from "../components/Insights";
import { Icon } from "../components/Icon";
import { useState } from "react";
import type { Data } from "../domain/model";
import {
  activeSession,
  completedSets,
  displayDay,
  history,
} from "../domain/selectors";
import type { Action } from "../domain/transitions";
import { Confirm, Header } from "../components/Controls";
import { SessionEditor } from "../components/SessionEditor";
export function HistoryPage({
  data,
  act,
  selected,
  select,
  toWorkout,
  undo,
  canUndo,
}: {
  data: Data;
  act: (a: Action) => boolean;
  undo: () => void;
  canUndo: boolean;
  selected: string | null;
  select: (id: string | null) => void;
  toWorkout: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [exerciseId, setExerciseId] = useState("");
  const session = data.sessions.find(
    (s) => s.id === selected && s.status === "completed",
  );
  if (data.correction)
    return (
      <section className="page">
        <Header
          title="Correct a workout"
          detail="Your original stays intact until you review and save. This draft is saved as you edit."
        />
        <SessionEditor
          undo={undo}
          canUndo={canUndo}
          key={`correction-${data.correction.originalId}`}
          correction
          data={data}
          session={data.correction.draft}
          act={act}
        />
      </section>
    );
  if (session)
    return (
      <section className="page">
        <button className="back" onClick={() => select(null)}>
          ← All history
        </button>
        <Header title={session.name} detail={displayDay(session.day)} />
        <div className="card summary-card">
          <strong>
            {completedSets(session).length}
            <small>completed sets</small>
          </strong>
          <strong>
            {session.exercises.filter((e) => !e.skipped).length}
            <small>exercises</small>
          </strong>
        </div>
        <div className="actions">
          <button
            className="primary"
            onClick={() => act({ type: "correct", id: session.id })}
          >
            Correct workout
          </button>
          <button
            disabled={!!activeSession(data)}
            onClick={() => {
              if (act({ type: "start", repeatId: session.id })) toWorkout();
            }}
          >
            Repeat workout
          </button>
        </div>
        {activeSession(data) && (
          <p>Resume or discard the active workout before repeating.</p>
        )}
        <div className="stack">
          {session.exercises.map((e) => (
            <article className="card" key={e.id}>
              <h2>{e.name}</h2>
              {e.skipped ? (
                <p>Skipped</p>
              ) : (
                <ol className="history-sets">
                  {e.sets.map((set) => (
                    <li key={set.id}>
                      <strong>
                        {set.weight} <small>kg</small> × {set.reps}{" "}
                        <small>
                          {e.measure === "seconds" ? "seconds" : "reps"}
                          {e.perSide ? " per side" : ""}
                        </small>
                      </strong>
                      {set.note && <p>{set.note}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </article>
          ))}
        </div>
        <button className="danger-text" onClick={() => setDeleting(true)}>
          Delete workout
        </button>
        {deleting && (
          <Confirm
            title="Delete this workout?"
            text="It will be removed from history and previous performance. Undo is available immediately afterwards."
            label="Delete workout"
            danger
            close={() => setDeleting(false)}
            onConfirm={() => {
              if (act({ type: "delete-session", id: session.id })) select(null);
            }}
          />
        )}
      </section>
    );
  const sessions = history(data);
  const filtered = exerciseId
    ? sessions.filter((s) =>
        s.exercises.some(
          (e) =>
            e.exerciseId === exerciseId &&
            !e.skipped &&
            e.sets.some((set) => set.completedAt),
        ),
      )
    : sessions;
  return (
    <section className="page">
      <Header
        title="History & progression"
        detail="Your workouts, weights and reps over time."
      />
      <section className="progression-panel" aria-label="Exercise progression">
        <h2>Weight &amp; rep progression</h2>
        <p>
          Choose an exercise to see weights, reps or duration, and every
          recorded set.
        </p>
        <label>
          Exercise for progression
          <select
            value={exerciseId}
            onChange={(e) => setExerciseId(e.target.value)}
          >
            <option value="">Choose an exercise</option>
            {data.exercises
              .filter((e) =>
                sessions.some((s) =>
                  s.exercises.some(
                    (ex) =>
                      ex.exerciseId === e.id &&
                      !ex.skipped &&
                      ex.sets.some((set) => set.completedAt),
                  ),
                ),
              )
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </select>
        </label>
        {exerciseId && <ExerciseTrend data={data} exerciseId={exerciseId} />}
        {!exerciseId && (
          <p className="fine-print">
            All history is included by default. Your weekly muscle summary below
            shows set volume separately.
          </p>
        )}
      </section>
      <VolumeOverview data={data} act={act} compact />
      <div className="exercise-head">
        <h2>Workout log</h2>
        {exerciseId && (
          <button className="quiet" onClick={() => setExerciseId("")}>
            Show all workouts
          </button>
        )}
      </div>
      <p className="fine-print">
        Ordered by workout day, then start time. Backdated workouts belong to
        their workout day.
      </p>
      <div className="stack">
        {filtered.map((s) => (
          <button
            className="card history-item"
            key={s.id}
            onClick={() => select(s.id)}
          >
            <span className="history-date">{displayDay(s.day)}</span>
            <span className="history-title">
              {s.name}
              <span aria-hidden="true">
                <Icon name="arrow" />
              </span>
            </span>
            <span>
              {completedSets(s).length} completed sets ·{" "}
              {new Date(s.startedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              start
            </span>
            {exerciseId && (
              <span className="performance-inline">
                {s.exercises
                  .filter((e) => e.exerciseId === exerciseId && !e.skipped)
                  .flatMap((e) => e.sets)
                  .map((set) => `${set.weight} kg × ${set.reps}`)
                  .join(" · ")}
              </span>
            )}
          </button>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty">
          <h2>
            {exerciseId
              ? "No completed work yet"
              : "Your first session goes here."}
          </h2>
          <p>Finish a workout with a completed set to begin your log.</p>
        </div>
      )}
    </section>
  );
}
