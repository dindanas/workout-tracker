import { useState } from "react";
import { ScreenHeader } from "../components/ScreenHeader";
import type { Template } from "../models/types";

export const TemplatesPage = ({
  templates,
  onSelect,
  onCreateTemplate
}: {
  templates: Template[];
  onSelect: (id: string) => void;
  onCreateTemplate: (name: string) => void;
}) => {
  const [customName, setCustomName] = useState("Custom workout");

  return (
    <section className="page">
      <ScreenHeader title="Templates" subtitle="Pick a routine or edit details." />
      <div className="card-list">
        <div className="card card--form">
          <label>
            Custom workout name
            <input
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
            />
          </label>
          <button
            className="primary-button"
            type="button"
            onClick={() => onCreateTemplate(customName.trim() || "Custom workout")}
          >
            Save custom workout
          </button>
        </div>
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

