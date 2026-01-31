import { useMemo, useState } from "react";
import { ScreenHeader } from "../components/ScreenHeader";
import type { Session, Template } from "../models/types";

const todayISO = () => new Date().toISOString().slice(0, 10);

type LastSetData = {
  weight: string;
  reps: string;
  note: string;
};

export const WorkoutPage = ({
  templates,
  activeSession,
  onStart,
  onAddSet,
  onUpdateSet,
  onFinish,
  onAddCustomExercise,
  onToggleExerciseSkipped,
  sessions
}: {
  templates: Template[];
  activeSession: Session | null;
  sessions: Session[];
  onStart: (templateId: string, sessionDate: string) => void;
  onAddSet: (sessionId: string, exerciseId: string) => void;
  onUpdateSet: (
    sessionId: string,
    exerciseId: string,
    setId: string,
    updates: { weight?: string; reps?: string; note?: string }
  ) => void;
  onAddCustomExercise: (sessionId: string, name: string) => void;
  onToggleExerciseSkipped: (sessionId: string, exerciseId: string) => void;
  onFinish: (sessionId: string) => void;
}) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id ?? "");
  const [sessionDate, setSessionDate] = useState(todayISO());
  const [customExerciseName, setCustomExerciseName] = useState("");
  const [customExerciseSelection, setCustomExerciseSelection] = useState("");

  const exerciseLibrary = useMemo(() => {
    const names = new Set<string>();
    templates.forEach((template) => template.exercises.forEach((exercise) => names.add(exercise.name)));
    sessions.forEach((session) => session.exercises.forEach((exercise) => names.add(exercise.name)));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [sessions, templates]);

  const lastCompleted = useMemo(() => {
    const completedSessions = sessions.filter((session) => session.finishedAt);
    const map = new Map<string, LastSetData[]>();
    completedSessions.forEach((session) => {
      session.exercises.forEach((exercise) => {
        if (exercise.isSkipped) return;
        map.set(
          exercise.name,
          exercise.sets.map((set) => ({ weight: set.weight, reps: set.reps, note: set.note }))
        );
      });
    });
    return map;
  }, [sessions]);

  if (!activeSession) {
    return (
      <section className="page">
        <ScreenHeader title="Start Workout" subtitle="Pick the workout and date." />
        <div className="card stack">
          <label>
            Workout template
            <select value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)}>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Workout date
            <input
              type="date"
              value={sessionDate}
              onChange={(event) => setSessionDate(event.target.value)}
            />
          </label>
          <button
            className="primary-button"
            type="button"
            onClick={() => onStart(selectedTemplateId, sessionDate || todayISO())}
            disabled={!selectedTemplateId}
          >
            Start workout
          </button>
        </div>
      </section>
    );
  }

  const template = templates.find((item) => item.id === activeSession.templateId);

  const handleAddCustom = () => {
    const name = customExerciseSelection || customExerciseName.trim();
    if (!name) return;
    onAddCustomExercise(activeSession.id, name);
    setCustomExerciseSelection("");
    setCustomExerciseName("");
  };

  return (
    <section className="page">
      <ScreenHeader
        title={template ? template.name : activeSession.templateName}
        subtitle={`Workout date: ${activeSession.sessionDate}`}
        action={
          <button className="ghost-button" type="button" onClick={() => onFinish(activeSession.id)}>
            Finish
          </button>
        }
      />
      <div className="card stack">
        <label>
          Add exercise from history
          <select
            value={customExerciseSelection}
            onChange={(event) => setCustomExerciseSelection(event.target.value)}
          >
            <option value="">Select an exercise</option>
            {exerciseLibrary.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Or add a new exercise
          <input
            placeholder="New exercise name"
            value={customExerciseName}
            onChange={(event) => setCustomExerciseName(event.target.value)}
          />
        </label>
        <button className="primary-button" type="button" onClick={handleAddCustom}>
          + Add exercise
        </button>
      </div>
      <div className="stack">
        {activeSession.exercises.map((exercise) => {
          const exerciseName = exercise.name || template?.exercises.find((item) => item.id === exercise.exerciseId)?.name;
          const lastSets = lastCompleted.get(exercise.name) ?? [];
          return (
            <div key={exercise.id} className={`card ${exercise.isSkipped ? "card--skipped" : ""}`}>
              <div className="card__header">
                <div>
                  <h2>{exerciseName ?? "Exercise"}</h2>
                  {exercise.isSkipped ? <p className="muted">Skipped for this session</p> : null}
                </div>
                <div className="chip-group">
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => onAddSet(activeSession.id, exercise.exerciseId)}
                    disabled={exercise.isSkipped}
                  >
                    + Add set
                  </button>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => onToggleExerciseSkipped(activeSession.id, exercise.exerciseId)}
                  >
                    {exercise.isSkipped ? "Undo skip" : "Skip"}
                  </button>
                </div>
              </div>
              {!exercise.isSkipped && (
                <div className="set-grid">
                  {exercise.sets.map((set, index) => {
                    const lastSet = lastSets[index];
                    return (
                      <div key={set.id} className="set-row">
                        <span className="set-row__index">Set {index + 1}</span>
                        <label>
                          Weight (kg)
                          <input
                            inputMode="decimal"
                            placeholder={lastSet?.weight || "kg"}
                            value={set.weight}
                            className={set.weight ? "" : "input--prefill"}
                            onChange={(event) =>
                              onUpdateSet(activeSession.id, exercise.exerciseId, set.id, {
                                weight: event.target.value
                              })
                            }
                          />
                        </label>
                        <label>
                          Reps
                          <input
                            inputMode="numeric"
                            placeholder={lastSet?.reps || "reps"}
                            value={set.reps}
                            className={set.reps ? "" : "input--prefill"}
                            onChange={(event) =>
                              onUpdateSet(activeSession.id, exercise.exerciseId, set.id, {
                                reps: event.target.value
                              })
                            }
                          />
                        </label>
                        <label>
                          Note
                          <input
                            placeholder={lastSet?.note || "optional"}
                            value={set.note}
                            className={set.note ? "" : "input--prefill"}
                            onChange={(event) =>
                              onUpdateSet(activeSession.id, exercise.exerciseId, set.id, {
                                note: event.target.value
                              })
                            }
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

