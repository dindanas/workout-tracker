import { useEffect, useState } from "react";
import { type Data, type Session, type WorkoutSet } from "../domain/model";
import {
  completedSets,
  displayDay,
  previousPerformance,
  unfinishedCount,
} from "../domain/selectors";
import { assistedExercise } from "../domain/analytics";
import { move, type Action } from "../domain/transitions";
import { SwipeToRemove } from "./SwipeToRemove";
import { Confirm, Dialog, ExercisePicker } from "./Controls";
export function SessionEditor({
  data,
  session,
  act,
  correction = false,
  undo,
  canUndo,
}: {
  data: Data;
  session: Session;
  act: (a: Action) => boolean;
  correction?: boolean;
  undo: () => void;
  canUndo: boolean;
}) {
  const [picker, setPicker] = useState(false);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [rename, setRename] = useState(false);
  const [name, setName] = useState(session.name);
  const [skip, setSkip] = useState<string | null>(null);
  const change = (fn: (s: Session) => void) =>
    act({ type: "session", id: session.id, change: fn });
  const updateSet = (
    exerciseIndex: number,
    setIndex: number,
    patch: Partial<WorkoutSet>,
  ) =>
    change((s) => {
      Object.assign(s.exercises[exerciseIndex].sets[setIndex], patch);
    });
  const completed = completedSets(session).length;
  const next = session.exercises.find(
    (e) => !e.skipped && e.sets.some((s) => !s.completedAt),
  );
  const nextIndex = next?.sets.findIndex((s) => !s.completedAt) ?? -1;
  return (
    <>
      <div className="workout-bar">
        <div>
          <span className="live-dot" />
          {correction ? "History correction" : "Workout in progress"}
          <small>
            {completed} {completed === 1 ? "set" : "sets"} complete
          </small>
        </div>
        <div className="actions">
          {canUndo && (
            <button
              className="quiet"
              aria-label="Undo last change"
              onClick={undo}
            >
              Undo
            </button>
          )}{" "}
          <button className="primary" onClick={() => setReview(true)}>
            {correction ? "Review changes" : "Finish"}
          </button>
        </div>
        {!correction && next && (
          <button
            className="continue-set"
            onClick={() => {
              const row = document.getElementById(
                "row-" + next.sets[nextIndex].id,
              );
              row?.scrollIntoView({ block: "center" });
              row?.focus({ preventScroll: true });
            }}
          >
            Continue {session.name} · {next.name}, set {nextIndex + 1}
          </button>
        )}
      </div>
      <div className="session-heading">
        <h2>{session.name}</h2>
        <button
          onClick={() => {
            setName(session.name);
            setRename(true);
          }}
          className="quiet"
        >
          Rename
        </button>
      </div>
      <label className="date-field">
        Workout day
        <input
          aria-label="Workout day"
          type="date"
          value={session.day}
          onChange={(e) => {
            if (e.target.value)
              change((s) => {
                s.day = e.target.value;
              });
          }}
        />
      </label>
      {!correction && <RestTimer data={data} act={act} />}
      {!session.exercises.length && (
        <div className="empty">
          <h2>A clean slate</h2>
          <p>
            Add an exercise, then log your first set. Zero kg means bodyweight.
          </p>
        </div>
      )}
      <div className="exercise-list">
        {session.exercises.map((exercise, ei) => {
          const previous = previousPerformance(
            data,
            exercise.exerciseId,
            session,
          );
          const setContext = (index: number) =>
            `${exercise.name}, exercise ${ei + 1}, set ${index + 1}`;
          return (
            <SwipeToRemove
              key={exercise.id}
              name={exercise.name}
              enabled={!correction}
              remove={() =>
                change((s) => {
                  s.exercises.splice(ei, 1);
                })
              }
            >
              <section
                className={`exercise-card ${exercise.skipped ? "skipped" : ""}`}
                aria-label={`${exercise.name}, exercise ${ei + 1}`}
              >
                <div className="exercise-head">
                  <div>
                    <p className="eyebrow">
                      EXERCISE {String(ei + 1).padStart(2, "0")}
                    </p>
                    <h3>{exercise.name}</h3>
                    {(exercise.targetReps || exercise.perSide) && (
                      <p className="fine-print">
                        {exercise.targetReps
                          ? `Target: ${exercise.targetReps} ${exercise.measure === "seconds" ? "seconds" : "reps"}`
                          : "Reps open"}
                        {exercise.perSide ? " per side" : ""} · previous
                        performance is your guide
                      </p>
                    )}
                  </div>
                  <details className="exercise-menu">
                    <summary
                      aria-label={`Options for ${exercise.name}, exercise ${ei + 1}`}
                    >
                      Options
                    </summary>
                    <div className="menu-actions">
                      <button
                        disabled={ei === 0}
                        onClick={() => change((s) => move(s.exercises, ei, -1))}
                      >
                        Move up
                      </button>
                      <button
                        disabled={ei === session.exercises.length - 1}
                        onClick={() => change((s) => move(s.exercises, ei, 1))}
                      >
                        Move down
                      </button>
                      <button
                        onClick={() => {
                          if (exercise.skipped)
                            change((s) => {
                              s.exercises[ei].skipped = false;
                            });
                          else setSkip(exercise.id);
                        }}
                      >
                        {exercise.skipped ? "Unskip" : "Skip exercise"}
                      </button>
                      <button onClick={() => setReplacing(exercise.id)}>
                        Replace exercise
                      </button>
                      <button
                        className="danger-text"
                        onClick={() =>
                          change((s) => {
                            s.exercises.splice(ei, 1);
                          })
                        }
                      >
                        Remove exercise
                      </button>
                    </div>
                  </details>
                </div>
                {exercise.skipped ? (
                  <p className="skip-message">
                    Skipped for this workout.{" "}
                    <button
                      className="quiet"
                      onClick={() =>
                        change((s) => {
                          s.exercises[ei].skipped = false;
                        })
                      }
                    >
                      Unskip
                    </button>
                  </p>
                ) : (
                  <>
                    <p className="previous-caption">
                      {previous
                        ? `Previous · ${displayDay(previous.session.day)}`
                        : "No previous completed sets for this exercise"}
                    </p>
                    <div className="set-head" aria-hidden="true">
                      <span>SET</span>
                      <span>PREVIOUS</span>
                      <span>
                        {assistedExercise(exercise.name) ? "ASSIST KG" : "KG"}
                      </span>
                      <span>
                        {exercise.measure === "seconds" ? "SEC" : "REPS"}
                      </span>
                      <span>DONE</span>
                    </div>
                    {exercise.sets.map((set, si) => {
                      const prev = previous?.sets[si];
                      const weightSuggested =
                        !set.completedAt &&
                        (set.weightSuggested ??
                          (!!prev && set.weight === prev.weight));
                      const repsSuggested =
                        !set.completedAt &&
                        (set.repsSuggested ??
                          (!!prev && set.reps === prev.reps));
                      return (
                        <div
                          key={set.id}
                          id={"row-" + set.id}
                          tabIndex={-1}
                          className={`set-block ${set.completedAt ? "is-complete" : ""}`}
                        >
                          <div className="set-row">
                            <span className="set-number">{si + 1}</span>
                            <span className="previous-value">
                              {prev ? (
                                <>
                                  {prev.weight}
                                  <span>
                                    {" "}
                                    × {prev.reps}
                                    {exercise.measure === "seconds" ? "s" : ""}
                                  </span>
                                </>
                              ) : (
                                "—"
                              )}
                            </span>
                            <input
                              aria-label={`${setContext(si)} ${assistedExercise(exercise.name) ? "assistance" : "weight"} in kg`}
                              inputMode="decimal"
                              maxLength={20}
                              placeholder="0"
                              className={
                                weightSuggested ? "is-suggested" : undefined
                              }
                              onFocus={(e) => e.currentTarget.select()}
                              onClick={(e) => e.currentTarget.select()}
                              value={set.weight}
                              onChange={(e) =>
                                updateSet(ei, si, {
                                  weight: e.target.value,
                                  weightSuggested: false,
                                  completedAt: null,
                                })
                              }
                            />
                            <input
                              aria-label={`${setContext(si)} ${exercise.measure === "seconds" ? "seconds" : "reps"}`}
                              inputMode="numeric"
                              maxLength={20}
                              placeholder="—"
                              className={
                                repsSuggested ? "is-suggested" : undefined
                              }
                              onFocus={(e) => e.currentTarget.select()}
                              onClick={(e) => e.currentTarget.select()}
                              value={set.reps}
                              onChange={(e) =>
                                updateSet(ei, si, {
                                  reps: e.target.value,
                                  repsSuggested: false,
                                  completedAt: null,
                                })
                              }
                            />
                            <button
                              className="complete-button"
                              aria-pressed={!!set.completedAt}
                              aria-label={`${set.completedAt ? "Uncomplete" : "Complete"} ${setContext(si)}`}
                              onClick={() =>
                                act({
                                  type: "complete",
                                  sessionId: session.id,
                                  exerciseId: exercise.id,
                                  setId: set.id,
                                })
                              }
                            >
                              {set.completedAt ? (
                                "✓"
                              ) : (
                                <span aria-hidden="true">○</span>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    <details className="set-details">
                      <summary>
                        Notes &amp; set options
                        {exercise.sets.some((set) => set.note)
                          ? " · notes added"
                          : ""}
                      </summary>
                      {exercise.sets.map((set, si) => {
                        const prev = previous?.sets[si];
                        return (
                          <div className="set-options" key={set.id}>
                            <label>
                              Set {si + 1} · optional note
                              <input
                                aria-label={`${setContext(si)} note`}
                                maxLength={500}
                                value={set.note}
                                onChange={(e) =>
                                  updateSet(ei, si, { note: e.target.value })
                                }
                              />
                            </label>
                            <div className="actions">
                              {prev && (
                                <button
                                  onClick={() =>
                                    updateSet(ei, si, {
                                      weight: prev.weight,
                                      weightSuggested: true,
                                      repsSuggested: true,
                                      reps: prev.reps,
                                      completedAt: null,
                                    })
                                  }
                                >
                                  Copy previous to set {si + 1}
                                </button>
                              )}
                              <button
                                className="danger-text"
                                aria-label={`Remove ${setContext(si)}`}
                                onClick={() =>
                                  change((s) => {
                                    s.exercises[ei].sets.splice(si, 1);
                                  })
                                }
                              >
                                Remove set {si + 1}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </details>
                    <button
                      className="add-set"
                      disabled={exercise.sets.length >= 100}
                      onClick={() =>
                        act({
                          type: "add-set",
                          sessionId: session.id,
                          sessionExerciseId: exercise.id,
                        })
                      }
                    >
                      + Add set<span>{exercise.name}</span>
                    </button>
                  </>
                )}
              </section>
            </SwipeToRemove>
          );
        })}
      </div>
      <button className="secondary" onClick={() => setPicker(true)}>
        + Add exercise
      </button>
      <div className="session-footer">
        <p>
          Only sets you mark done count. Editing weight or reps uncompletes that
          set.
        </p>
        <button className="danger-text" onClick={() => setDiscard(true)}>
          {correction ? "Cancel correction" : "Discard workout"}
        </button>
      </div>
      {picker && (
        <ExercisePicker
          data={data}
          close={() => setPicker(false)}
          add={(exerciseId, name) =>
            act({
              type: "add-exercise",
              target: "session",
              targetId: session.id,
              exerciseId,
              name,
            })
          }
        />
      )}
      {replacing && session.exercises.some((e) => e.id === replacing) && (
        <ExercisePicker
          data={data}
          replacing={session.exercises.find((e) => e.id === replacing)!}
          close={() => setReplacing(null)}
          add={(exerciseId, name) =>
            act({
              type: "replace-exercise",
              sessionId: session.id,
              sessionExerciseId: replacing,
              exerciseId,
              name,
            })
          }
        />
      )}
      {rename && (
        <Dialog title="Workout name" close={() => setRename(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                change((s) => {
                  s.name = name.trim();
                })
              )
                setRename(false);
            }}
          >
            <label>
              Name
              <input
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button className="primary">Save name</button>
          </form>
        </Dialog>
      )}
      {skip && (
        <Confirm
          title="Skip this exercise?"
          text="This clears completion marks for its sets and keeps the entered values. You can undo this change."
          label="Skip exercise"
          close={() => setSkip(null)}
          onConfirm={() =>
            change((s) => {
              const ex = s.exercises.find((e) => e.id === skip)!;
              ex.skipped = true;
              ex.sets.forEach((set) => {
                set.completedAt = null;
              });
            })
          }
        />
      )}
      {review && (
        <Dialog
          title={correction ? "Save correction" : "Finish workout"}
          close={() => setReview(false)}
        >
          <p>
            <strong>{completed} completed sets</strong> across{" "}
            {
              session.exercises.filter(
                (e) => !e.skipped && e.sets.some((s) => s.completedAt),
              ).length
            }{" "}
            exercises.
          </p>
          <p>
            {unfinishedCount(session)} unfinished sets will be left out of
            history. Skipped exercises remain labelled. Entered values in
            unfinished sets will be removed.
          </p>
          {!completed && (
            <p role="alert">
              Complete a valid set first. Empty workouts cannot be finished.
            </p>
          )}
          <div className="actions">
            <button onClick={() => setReview(false)}>Keep editing</button>
            <button
              className="primary"
              disabled={!completed}
              onClick={() => {
                if (act({ type: "finish", id: session.id })) setReview(false);
              }}
            >
              {correction ? "Save corrected workout" : "Finish & save"}
            </button>
          </div>
        </Dialog>
      )}
      {discard && (
        <Confirm
          title={
            correction ? "Cancel this correction?" : "Discard this workout?"
          }
          text={
            correction
              ? "Your original finished workout will be kept."
              : "This removes the draft and its sets. You can use Undo immediately afterwards."
          }
          label={correction ? "Cancel correction" : "Discard workout"}
          danger
          close={() => setDiscard(false)}
          onConfirm={() =>
            act(
              correction
                ? { type: "cancel-correction" }
                : { type: "discard", id: session.id },
            )
          }
        />
      )}
    </>
  );
}
function RestTimer({ data, act }: { data: Data; act: (a: Action) => boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const remaining = data.timer
    ? Math.max(0, Math.ceil((Date.parse(data.timer.endAt) - now) / 1000))
    : null;
  return (
    <section className="rest-timer" aria-label="Rest timer">
      <div>
        <span className="eyebrow">REST TIMER</span>
        <strong role="timer" aria-live="off">
          {remaining === null
            ? `${data.settings.restSeconds}s`
            : remaining === 0
              ? "Rest complete"
              : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}
        </strong>
      </div>
      <div className="actions">
        {remaining === null ? (
          <button
            onClick={() =>
              act({ type: "rest", seconds: data.settings.restSeconds })
            }
          >
            Start rest
          </button>
        ) : (
          <>
            <button
              aria-label="Add 30 seconds rest"
              onClick={() => act({ type: "rest", seconds: remaining + 30 })}
            >
              +30s
            </button>
            <button onClick={() => act({ type: "rest", seconds: null })}>
              Skip rest
            </button>
          </>
        )}
      </div>
    </section>
  );
}
