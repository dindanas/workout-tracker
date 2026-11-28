import type { Appearance } from "../state/appearance";
import { useState, type ChangeEvent } from "react";
import { initialData, localDay, type Data } from "../domain/model";
import { completedSets } from "../domain/selectors";
import type { Action } from "../domain/transitions";
import {
  download,
  exportBackup,
  parseBackup,
  type WorkoutStore,
} from "../storage/storage";
import { Confirm, Dialog, Header } from "../components/Controls";
export function SettingsPage({
  data,
  act,
  store,
  offline,
  appearance,
  changeAppearance,
}: {
  data: Data;
  act: (a: Action) => boolean;
  store: WorkoutStore;
  offline: boolean;
  appearance: Appearance;
  changeAppearance: (appearance: Appearance) => void;
}) {
  const [candidate, setCandidate] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setError("");
    if (!file) return;
    try {
      if (file.size > 20_000_000) throw new Error("Backup exceeds 20 MB.");
      setCandidate(parseBackup(await file.text()));
    } catch {
      setError(
        "This file is not a supported, valid Workout backup. Nothing was changed.",
      );
    }
  };
  return (
    <section className="page">
      <Header title="Settings" detail="Simple tools. Your data stays yours." />
      <section className="card">
        <label>
          Appearance
          <select
            value={appearance}
            onChange={(event) =>
              changeAppearance(event.target.value as Appearance)
            }
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="system">Follow device</option>
          </select>
        </label>
      </section>
      <section className="card">
        <h2>On this device</h2>
        <p>
          Your workouts live in this browser’s local storage. This is not a
          backup or permanent storage. Clearing website data, private browsing,
          storage eviction, or changing devices can remove your log. Export
          regularly and keep a copy elsewhere.
        </p>
        <p>
          <strong>
            {offline
              ? "App shell cached for offline use."
              : "Offline app shell not confirmed yet. Keep this page online until ready."}
          </strong>{" "}
          Your browser controls how long cached files are kept.
        </p>
        <p>
          Weights are stored in kilograms, including 0 kg for bodyweight. Units
          are never converted.
        </p>
      </section>
      <section className="card">
        <h2>Rest between sets</h2>
        <label>
          Default rest duration
          <select
            value={data.settings.restSeconds}
            onChange={(e) =>
              act({ type: "settings", restSeconds: Number(e.target.value) })
            }
          >
            {[
              ...new Set([
                30,
                60,
                90,
                120,
                180,
                300,
                data.settings.restSeconds,
              ]),
            ]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n} seconds
                </option>
              ))}
          </select>
        </label>
        <p>
          The timer uses an end time and catches up when you return. Background
          alerts are not provided.
        </p>
      </section>
      <section className="card">
        <h2>Backup & restore</h2>
        <p>
          A versioned JSON backup includes exercises, routines, history, active
          workout, correction draft, and settings.
        </p>
        <button
          className="primary"
          onClick={() =>
            download(`workout-backup-${localDay()}.json`, exportBackup(data))
          }
        >
          Export backup
        </button>
        <label className="file-label">
          Choose backup to preview
          <input
            type="file"
            accept="application/json,.json"
            onChange={(event) => void read(event)}
          />
        </label>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
      </section>
      <section className="card">
        <h2>Install on iPhone</h2>
        <p>
          Open the deployed site in Safari, choose Share → Add to Home Screen.
          Open it online once and wait for “Offline ready.” Browser and
          installed app storage may differ; use a backup when moving your log.
        </p>
      </section>
      <section className="card danger-zone">
        <h2>Start over</h2>
        <p>
          Export first. This replaces the entire local log, including active
          work, with fresh starter routines.
        </p>
        <button className="danger-text" onClick={() => setReset(true)}>
          Replace all local data
        </button>
      </section>
      {candidate && (
        <Dialog
          title="Preview backup"
          close={() => {
            if (!busy) setCandidate(null);
          }}
        >
          <p>
            {candidate.routines.length} routines · {candidate.exercises.length}{" "}
            reusable exercises
          </p>
          <p>
            {candidate.sessions.filter((s) => s.status === "completed").length}{" "}
            finished workouts ·{" "}
            {candidate.sessions.reduce(
              (n, s) => n + completedSets(s).length,
              0,
            )}{" "}
            completed sets
          </p>
          <p>
            {candidate.sessions.some((s) => s.status === "active")
              ? "Includes an active workout."
              : "No active workout."}{" "}
            {candidate.correction ? "Includes a history correction draft." : ""}
          </p>
          <p>
            <strong>This replaces your entire current log.</strong> Export your
            current data first. No merge is performed.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              download(
                `workout-before-restore-${localDay()}.json`,
                exportBackup(data),
              )
            }
          >
            Export current log
          </button>
          <button
            disabled={busy}
            className="danger"
            onClick={async () => {
              setBusy(true);
              const ok = await store.replace(candidate);
              setBusy(false);
              if (ok) setCandidate(null);
              else
                setError(
                  "Restore was not applied. Check the save status, then retry.",
                );
            }}
          >
            Confirm replacement
          </button>
        </Dialog>
      )}
      {reset && (
        <Confirm
          title="Replace all local data?"
          text="All workouts and routines will be replaced. This cannot be undone. Export a backup first."
          label="Replace with fresh log"
          danger
          close={() => setReset(false)}
          onConfirm={() => {
            void store.replace(initialData());
          }}
        />
      )}
    </section>
  );
}
