import { ScreenHeader } from "../components/ScreenHeader";
import type { Template } from "../models/types";

export const TemplateEditorPage = ({
  template,
  onBack,
  onAddExercise,
  onRemoveExercise,
  onUpdateExercise,
  onRenameTemplate
}: {
  template: Template;
  onBack: () => void;
  onAddExercise: (templateId: string) => void;
  onRemoveExercise: (templateId: string, exerciseId: string) => void;
  onUpdateExercise: (templateId: string, exerciseId: string, updates: { name?: string; defaultSets?: number }) => void;
  onRenameTemplate: (templateId: string, name: string) => void;
}) => {
  return (
    <section className="page">
      <ScreenHeader
        title="Template editor"
        subtitle="Adjust exercises and default sets."
        action={
          <button className="ghost-button" type="button" onClick={onBack}>
            Back
          </button>
        }
      />
      <div className="stack">
        <div className="card card--form">
          <label>
            Template name
            <input
              value={template.name}
              onChange={(event) => onRenameTemplate(template.id, event.target.value)}
            />
          </label>
        </div>
        {template.exercises.map((exercise) => (
          <div key={exercise.id} className="card card--form">
            <label>
              Exercise name
              <input
                value={exercise.name}
                onChange={(event) =>
                  onUpdateExercise(template.id, exercise.id, { name: event.target.value })
                }
              />
            </label>
            <label>
              Default sets
              <input
                type="number"
                min={1}
                value={exercise.defaultSets}
                onChange={(event) =>
                  onUpdateExercise(template.id, exercise.id, {
                    defaultSets: Number(event.target.value || 1)
                  })
                }
              />
            </label>
            <button
              className="text-button text-button--danger"
              type="button"
              onClick={() => onRemoveExercise(template.id, exercise.id)}
            >
              Remove
            </button>
          </div>
        ))}
        <button className="primary-button" type="button" onClick={() => onAddExercise(template.id)}>
          + Add exercise
        </button>
      </div>
    </section>
  );
};

