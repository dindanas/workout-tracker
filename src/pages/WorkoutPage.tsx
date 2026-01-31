import { ScreenHeader } from "../components/ScreenHeader";
import type { Session, Template } from "../models/types";

export const WorkoutPage = ({
  templates,
  activeSession,
  onStart,
  onAddSet,
  onUpdateSet,
  onFinish
}: {
  templates: Template[];
  activeSession: Session | null;
  onStart: (templateId: string) => void;
  onAddSet: (sessionId: string, exerciseId: string) => void;
  onUpdateSet: (
    sessionId: string,
    exerciseId: string,
    setId: string,
    updates: { weight?: string; reps?: string; note?: string }
  ) => void;
  onFinish: (sessionId: string) => void;
}) => {
  if (!activeSession) {
    return (
      <section className="page">
        <ScreenHeader title="Start Workout" subtitle="Choose a template to begin." />
        <div className="card-list">
          {templates.map((template) => (
            <button
              key={template.id}
              className="card card--button"
              type="button"
              onClick={() => onStart(template.id)}
            >
              <div>
                <h2>{template.name}</h2>
                <p>{template.exercises.length} exercises</p>
              </div>
              <span className="pill">Start</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  const template = templates.find((item) => item.id === activeSession.templateId);

  return (
    <section className="page">
      <ScreenHeader
        title={template ? template.name : "Workout"}
        subtitle="Log sets quickly and keep moving."
        action={
          <button className="ghost-button" type="button" onClick={() => onFinish(activeSession.id)}>
            Finish
          </button>
        }
      />
      <div className="stack">
        {activeSession.exercises.map((exercise) => {
          const exerciseName = template?.exercises.find((item) => item.id === exercise.exerciseId)?.name;
          return (
            <div key={exercise.id} className="card">
              <div className="card__header">
                <h2>{exerciseName ?? "Exercise"}</h2>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => onAddSet(activeSession.id, exercise.exerciseId)}
                >
                  + Add set
                </button>
              </div>
              <div className="set-grid">
                {exercise.sets.map((set, index) => (
                  <div key={set.id} className="set-row">
                    <span className="set-row__index">Set {index + 1}</span>
                    <label>
                      Weight
                      <input
                        inputMode="decimal"
                        placeholder="lbs"
                        value={set.weight}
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
                        placeholder="reps"
                        value={set.reps}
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
                        placeholder="optional"
                        value={set.note}
                        onChange={(event) =>
                          onUpdateSet(activeSession.id, exercise.exerciseId, set.id, {
                            note: event.target.value
                          })
                        }
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
