import { RotationPreview } from "../components/RotationPreview";
import { lastRoutineSession } from "../domain/program";
import { displayDay } from "../domain/selectors";
import { ExerciseLibrary } from "../components/Insights";
import { useState } from "react";
import type { Data } from "../domain/model";
import { move, type Action } from "../domain/transitions";
import {
  Confirm,
  Dialog,
  ExercisePicker,
  Header,
} from "../components/Controls";
export function RoutinesPage({
  data,
  act,
  selected,
  select,
}: {
  data: Data;
  act: (a: Action) => boolean;
  selected: string | null;
  select: (id: string | null) => void;
}) {
  const [picker, setPicker] = useState(false);
  const [naming, setNaming] = useState<"create" | "rename" | string | null>(
    null,
  );
  const [name, setName] = useState("");
  const [deleting, setDeleting] = useState(false);
  const routine = data.routines.find((r) => r.id === selected);
  const openName = (mode: string, value: string) => {
    setName(value);
    setNaming(mode);
  };
  const nameDialog = naming && (
    <Dialog
      title={
        naming === "create"
          ? "New routine"
          : naming === "rename"
            ? "Rename routine"
            : "Rename reusable exercise"
      }
      close={() => setNaming(null)}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const ok = act(
            naming === "create"
              ? { type: "routine", name }
              : naming === "rename"
                ? { type: "routine", id: routine!.id, name }
                : { type: "rename-exercise", id: naming, name },
          );
          if (ok) setNaming(null);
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
        {naming !== "create" && naming !== "rename" && (
          <p>
            Updates this reusable exercise in all routines. Historical workout
            labels stay unchanged.
          </p>
        )}
        <button className="primary">Save name</button>
      </form>
    </Dialog>
  );
  if (!routine)
    return (
      <section className="page">
        <Header
          title="Routines"
          detail="A starting point, never a prerequisite."
          action={
            <button className="primary" onClick={() => openName("create", "")}>
              + New routine
            </button>
          }
        />
        <ExerciseLibrary data={data} act={act} />
        <div className="stack">
          {data.routines.map((r, index) => (
            <article className="card routine-list-item" key={r.id}>
              <span className="index-mark">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <h2>{r.name}</h2>
                <p>
                  {lastRoutineSession(data, r.id)
                    ? `Last completed · ${displayDay(lastRoutineSession(data, r.id)!.day)}`
                    : "Not yet performed"}
                </p>
                <p>
                  {r.items.length} exercises ·{" "}
                  {r.items.reduce((n, item) => n + item.defaultSets, 0)} planned
                  sets
                </p>
              </div>
              <button
                aria-label={`Edit ${r.name}`}
                onClick={() => select(r.id)}
              >
                Edit
              </button>
            </article>
          ))}
          {!data.routines.length && (
            <div className="empty">
              <h2>Your routines, your way</h2>
              <p>Create a routine or start an empty workout.</p>
            </div>
          )}
        </div>
        {nameDialog}
      </section>
    );
  return (
    <section className="page">
      <button className="back" onClick={() => select(null)}>
        ← All routines
      </button>
      <Header
        title={routine.name}
        detail="Changes apply to future workouts."
        action={
          <button onClick={() => openName("rename", routine.name)}>
            Rename
          </button>
        }
      />
      <RotationPreview
        key={routine.id}
        data={data}
        act={act}
        routine={routine}
      />
      <div className="stack">
        {routine.items.map((item, index) => {
          const exercise = data.exercises.find(
            (e) => e.id === item.exerciseId,
          )!;
          return (
            <article className="card" key={item.id}>
              <div className="exercise-head">
                <div>
                  <p className="eyebrow">EXERCISE {index + 1}</p>
                  <h2>{exercise.name}</h2>
                </div>
                <button
                  aria-label={`Rename ${exercise.name}`}
                  onClick={() => openName(exercise.id, exercise.name)}
                >
                  Rename
                </button>
              </div>
              <p>
                {item.targetReps
                  ? `${item.defaultSets} × ${item.targetReps} ${item.measure === "seconds" ? "seconds" : "reps"}${item.perSide ? " per side" : ""}`
                  : "Reps open · previous performance is your guide"}
              </p>
              <label>
                Default sets for {exercise.name}
                <select
                  value={item.defaultSets}
                  onChange={(e) =>
                    act({
                      type: "routine-item",
                      routineId: routine.id,
                      itemId: item.id,
                      count: Number(e.target.value),
                    })
                  }
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1} {i === 0 ? "set" : "sets"}
                    </option>
                  ))}
                </select>
              </label>
              <div className="actions">
                <button
                  aria-label={`Move ${exercise.name} up`}
                  disabled={!index}
                  onClick={() =>
                    act({
                      type: "edit-routine",
                      id: routine.id,
                      change: (r) => move(r.items, index, -1),
                    })
                  }
                >
                  ↑ Up
                </button>
                <button
                  aria-label={`Move ${exercise.name} down`}
                  disabled={index === routine.items.length - 1}
                  onClick={() =>
                    act({
                      type: "edit-routine",
                      id: routine.id,
                      change: (r) => move(r.items, index, 1),
                    })
                  }
                >
                  ↓ Down
                </button>
                <button
                  className="danger-text"
                  aria-label={`Remove ${exercise.name} from routine`}
                  onClick={() =>
                    act({
                      type: "edit-routine",
                      id: routine.id,
                      change: (r) => {
                        r.items.splice(index, 1);
                      },
                    })
                  }
                >
                  Remove
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <button className="secondary" onClick={() => setPicker(true)}>
        + Add exercise
      </button>
      <div className="actions">
        <button
          onClick={() => act({ type: "duplicate-routine", id: routine.id })}
        >
          Duplicate routine
        </button>
        <button className="danger-text" onClick={() => setDeleting(true)}>
          Delete routine
        </button>
      </div>
      {nameDialog}
      {picker && (
        <ExercisePicker
          data={data}
          close={() => setPicker(false)}
          add={(exerciseId, name) =>
            act({
              type: "add-exercise",
              target: "routine",
              targetId: routine.id,
              exerciseId,
              name,
            })
          }
        />
      )}
      {deleting && (
        <Confirm
          title="Delete this routine?"
          text="Past workouts and reusable exercises will be kept. Undo is available immediately afterwards."
          label="Delete routine"
          danger
          close={() => setDeleting(false)}
          onConfirm={() => {
            if (act({ type: "delete-routine", id: routine.id })) select(null);
          }}
        />
      )}
    </section>
  );
}
