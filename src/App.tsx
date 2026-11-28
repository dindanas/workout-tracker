import { FloatingRest } from "./components/FloatingRest";
import { useEffect, useState } from "react";
import { BottomNav, type Tab } from "./components/BottomNav";
import { Header } from "./components/Controls";
import { activeSession } from "./domain/selectors";
import { initialData, localDay } from "./domain/model";
import type { Action } from "./domain/transitions";
import { useAppearance } from "./state/appearance";
import { useApp } from "./state/AppState";
import { download, exportBackup } from "./storage/storage";
import { usePwa } from "./pwa";
import { WorkoutPage } from "./pages/WorkoutPage";
import { RoutinesPage } from "./pages/RoutinesPage";
import { HistoryPage } from "./pages/HistoryPage";
import { SettingsPage } from "./pages/SettingsPage";
const tabs = ["workout", "routines", "history", "settings"];
function route() {
  const [tab, id] = location.hash.slice(1).split("/");
  return {
    tab: tabs.includes(tab) ? (tab as Tab) : ("workout" as Tab),
    id: id ?? null,
  };
}
export function App() {
  const state = useApp();
  const { appearance, changeAppearance } = useAppearance();
  const { data, store } = state;
  const [current, setCurrent] = useState(route);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);
  const pwa = usePwa();
  useEffect(() => {
    const handler = () => {
      setCurrent(route());
      setError("");
      requestAnimationFrame(() => {
        if (!document.querySelector("dialog[open]"))
          document.getElementById("page-title")?.focus();
      });
    };
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  const navigate = (tab: Tab, id?: string | null) => {
    location.hash = `${tab}${id ? `/${id}` : ""}`;
  };
  const act = (action: Action) => {
    try {
      store.dispatch(action);
      setError("");
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "This change could not be applied.",
      );
      return false;
    }
  };
  const exportCurrent = () => {
    if (data) download(`workout-backup-${localDay()}.json`, exportBackup(data));
    else if (state.recovery) download("workout-recovery.json", state.recovery);
  };
  const update = async () => {
    setUpdating(true);
    if (!(await store.flush())) {
      setError("Save your changes or export them before updating.");
      setUpdating(false);
      return;
    }
    if (pwa.waiting) {
      const reload = () => location.reload();
      navigator.serviceWorker.addEventListener("controllerchange", reload, {
        once: true,
      });
      pwa.waiting.postMessage({ type: "ACTIVATE" });
    } else location.reload();
  };
  if (!data)
    return (
      <main className="content recovery">
        <Header title="Your log needs attention" />
        <div className="card">
          <p role="alert">{state.message}</p>
          <p>
            Your stored content has not been overwritten. Export it for recovery
            before replacing it. Unsupported backups require a matching app
            version.
          </p>
          {state.recovery && (
            <button onClick={exportCurrent}>Export stored content</button>
          )}
          <button onClick={() => location.reload()}>Retry opening</button>
          <button
            className="danger"
            onClick={() => {
              if (
                confirm(
                  "Replace the unreadable log with a fresh one? Export it first.",
                )
              )
                void store.replace(initialData());
            }}
          >
            Replace with fresh log
          </button>
        </div>
      </main>
    );
  const active = activeSession(data);
  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <div className="status-wrap">
        <div
          className={`save-status ${state.status}`}
          role="status"
          aria-live="polite"
        >
          <span>
            {state.status === "saved" ? "● Saved locally" : state.message}
          </span>
          <span className="offline-status">
            {pwa.offline ? "Offline ready" : "Offline not ready"}
          </span>
        </div>
        {["error", "conflict"].includes(state.status) && (
          <div className="save-actions">
            {state.status !== "conflict" && (
              <button onClick={() => void store.flush()}>Retry save</button>
            )}
            <button onClick={exportCurrent}>Export current edits</button>
            {state.status === "conflict" && (
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Load the saved version and discard this tab’s edits? Export them first.",
                    )
                  )
                    store.loadRemote();
                }}
              >
                Load saved version
              </button>
            )}
          </div>
        )}
      </div>
      {(pwa.waiting || (pwa.changed && !pwa.offline)) && (
        <div className="update-banner">
          <p>An app update is ready. Save and reload to use it.</p>
          <button disabled={updating} onClick={() => void update()}>
            {updating ? "Updating…" : "Save & update"}
          </button>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <p>{error}</p>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}
      <main id="main" className="content" tabIndex={-1}>
        {active && current.tab !== "workout" && (
          <button className="resume-banner" onClick={() => navigate("workout")}>
            Resume {active.name} <span>→</span>
          </button>
        )}
        {data.correction && current.tab !== "history" && (
          <button className="resume-banner" onClick={() => navigate("history")}>
            Resume history correction <span>→</span>
          </button>
        )}
        {current.tab === "workout" && (
          <WorkoutPage
            data={data}
            act={act}
            undo={store.undo}
            canUndo={state.canUndo}
          />
        )}
        {current.tab === "routines" && (
          <RoutinesPage
            data={data}
            act={act}
            selected={current.id}
            select={(id) => navigate("routines", id)}
          />
        )}
        {current.tab === "history" && (
          <HistoryPage
            undo={store.undo}
            canUndo={state.canUndo}
            data={data}
            act={act}
            selected={current.id}
            select={(id) => navigate("history", id)}
            toWorkout={() => navigate("workout")}
          />
        )}
        {current.tab === "settings" && (
          <SettingsPage
            data={data}
            act={act}
            store={store}
            offline={pwa.offline}
            appearance={appearance}
            changeAppearance={changeAppearance}
          />
        )}
        {state.canUndo &&
          !(active && current.tab === "workout") &&
          !(data.correction && current.tab === "history") && (
            <div className="undo-bar">
              <span>Last change can be undone</span>
              <button onClick={store.undo}>Undo</button>
            </div>
          )}
      </main>
      <FloatingRest data={data} act={act} />
      <BottomNav active={current.tab} navigate={navigate} />
    </div>
  );
}
