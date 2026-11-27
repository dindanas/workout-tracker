import { useEffect, useRef, useState, useId, type ReactNode } from "react";
import {
  replacementOptions,
  normalizeExerciseName,
} from "../domain/replacements";
import type { Data } from "../domain/model";
export function Header({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">WORKOUT / PERSONAL LOG</p>
        <h1 tabIndex={-1} id="page-title">
          {title}
        </h1>
        {detail && <p>{detail}</p>}
      </div>
      {action}
    </header>
  );
}
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [previous] = useState(
    () => document.activeElement as HTMLElement | null,
  );
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog
      ?.querySelector<HTMLElement>("input:not([type=file]), textarea, select")
      ?.focus();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, [previous]);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, summary, a[href], [tabindex="0"]',
          ),
        ).filter((el) => el.getClientRects().length);
        const first = controls[0],
          last = controls.at(-1);
        if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        }
      }}
      aria-labelledby={titleId}
    >
      <div className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button
          onClick={close}
          aria-label="Close dialog"
          className="icon-button"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function ExercisePicker({
  data,
  add,
  close,
  replacing,
}: {
  replacing?: { exerciseId: string; name: string };
  data: Data;
  add: (exerciseId?: string, name?: string) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const options = (
    replacing
      ? replacementOptions(data, replacing)
      : data.exercises.map((e) => ({ ...e, suggested: false }))
  ).filter((e) =>
    normalizeExerciseName(e.name).includes(normalizeExerciseName(query)),
  );
  return (
    <Dialog
      title={replacing ? `Replace ${replacing.name}` : "Add an exercise"}
      close={close}
    >
      <p>
        Reuse an exercise to keep its performance history. A new exercise has
        its own identity, even with the same name.
      </p>
      {replacing && (
        <p>
          Related exercises appear first. Replacing clears this exercise’s
          current sets and uses the replacement’s previous values. Undo restores
          the original. Your routine stays unchanged.
        </p>
      )}
      <label>
        Search or new exercise name
        <input
          autoFocus
          ref={ref}
          maxLength={120}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="picker-list">
        {options.map((e) => (
          <button
            key={e.id ?? e.name}
            className="list-button"
            onClick={() => {
              add(e.id, e.name);
              close();
            }}
          >
            <span>{e.name}</span>
            <small>
              {e.suggested
                ? "Suggested · same muscle group"
                : e.id
                  ? `Reuse · ${e.id.slice(0, 6)}`
                  : "New exercise"}
            </small>
          </button>
        ))}
      </div>
      <button
        className="primary"
        disabled={
          !query.trim() ||
          data.exercises.some(
            (e) => e.name.trim().toLowerCase() === query.trim().toLowerCase(),
          )
        }
        onClick={() => {
          add(undefined, query);
          close();
        }}
      >
        Create “{query.trim() || "new exercise"}”
      </button>
    </Dialog>
  );
}
export function Confirm({
  title,
  text,
  label,
  onConfirm,
  close,
  danger = false,
}: {
  title: string;
  text: string;
  label: string;
  onConfirm: () => void;
  close: () => void;
  danger?: boolean;
}) {
  return (
    <Dialog title={title} close={close}>
      <p>{text}</p>
      <div className="actions">
        <button onClick={close}>Keep editing</button>
        <button
          className={danger ? "danger" : "primary"}
          onClick={() => {
            onConfirm();
            close();
          }}
        >
          {label}
        </button>
      </div>
    </Dialog>
  );
}
