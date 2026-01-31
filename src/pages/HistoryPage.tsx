import { ScreenHeader } from "../components/ScreenHeader";
import type { Session, Template } from "../models/types";

export const HistoryPage = ({
  sessions,
  templates,
  selectedSession,
  onSelectSession
}: {
  sessions: Session[];
  templates: Template[];
  selectedSession: Session | null;
  onSelectSession: (sessionId: string | null) => void;
}) => {
  if (selectedSession) {
    const template = templates.find((item) => item.id === selectedSession.templateId);
    return (
      <section className="page">
        <ScreenHeader
          title={template ? template.name : "Session"}
          subtitle={new Date(selectedSession.startedAt).toLocaleString()}
          action={
            <button className="ghost-button" type="button" onClick={() => onSelectSession(null)}>
              Back
            </button>
          }
        />
        <div className="card card--empty">
          <p>Date: {selectedSession.sessionDate}</p>
        </div>
        <div className="stack">
          {selectedSession.exercises.map((exercise) => {
            const exerciseName = exercise.name || template?.exercises.find((item) => item.id === exercise.exerciseId)?.name;
            return (
              <div key={exercise.id} className="card">
                <div className="card__header">
                  <h2>{exerciseName ?? "Exercise"}</h2>
                  {exercise.isSkipped ? <span className="pill">Skipped</span> : null}
                </div>
                {!exercise.isSkipped && (
                  <div className="set-grid">
                    {exercise.sets.map((set, index) => (
                      <div key={set.id} className="set-row">
                        <span className="set-row__index">Set {index + 1}</span>
                        <div className="set-row__value">
                          <strong>{set.weight || "-"}</strong> kg
                        </div>
                        <div className="set-row__value">
                          <strong>{set.reps || "-"}</strong> reps
                        </div>
                        <div className="set-row__note">{set.note || "No note"}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="page">
      <ScreenHeader title="History" subtitle="Sessions logged in this run." />
      <div className="card-list">
        {sessions
          .filter((session) => session.finishedAt)
          .map((session) => {
            const templateName = templates.find((item) => item.id === session.templateId)?.name ?? session.templateName;
            return (
              <button
                key={session.id}
                className="card card--button"
                type="button"
                onClick={() => onSelectSession(session.id)}
              >
                <div>
                  <h2>{templateName}</h2>
                  <p>{session.sessionDate}</p>
                </div>
                <span className="pill">View</span>
              </button>
            );
          })}
        {!sessions.some((session) => session.finishedAt) && (
          <div className="card card--empty">
            <h2>No workouts yet</h2>
            <p>Finish a workout to see it here.</p>
          </div>
        )}
      </div>
    </section>
  );
};

