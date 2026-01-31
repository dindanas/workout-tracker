import { ScreenHeader } from "../components/ScreenHeader";
import type { Template } from "../models/types";

export const TemplatesPage = ({
  templates,
  onSelect
}: {
  templates: Template[];
  onSelect: (id: string) => void;
}) => {
  return (
    <section className="page">
      <ScreenHeader title="Templates" subtitle="Pick a routine or edit details." />
      <div className="card-list">
        {templates.map((template) => (
          <button
            key={template.id}
            className="card card--button"
            onClick={() => onSelect(template.id)}
            type="button"
          >
            <div>
              <h2>{template.name}</h2>
              <p>{template.exercises.length} exercises</p>
            </div>
            <span className="card__chevron">›</span>
          </button>
        ))}
      </div>
    </section>
  );
};
