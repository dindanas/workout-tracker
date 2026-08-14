import { useState } from "react";
import "./styles.css";
import { BottomNav, type TabKey } from "./components/BottomNav";
import { TemplatesPage } from "./pages/TemplatesPage";
import { TemplateEditorPage } from "./pages/TemplateEditorPage";
import { WorkoutPage } from "./pages/WorkoutPage";
import { HistoryPage } from "./pages/HistoryPage";
import { SettingsPage } from "./pages/SettingsPage";
import { useAppState } from "./state/AppState";
export const App = () => {
  const [activeTab, setActiveTab] = useState<TabKey>("workout"); const [templateId, setTemplateId] = useState<string | null>(null); const [sessionId, setSessionId] = useState<string | null>(null); const state = useAppState();
  const activeSession = state.sessions.find((item) => item.id === state.activeSessionId) ?? null;
  return <div className="app-shell"><main className="content">
    {activeTab === "templates" && !templateId && <TemplatesPage templates={state.templates} onSelect={setTemplateId} onCreateTemplate={(name) => setTemplateId(state.addTemplate(name))} />}
    {activeTab === "templates" && templateId && state.templates.find((item) => item.id === templateId) && <TemplateEditorPage template={state.templates.find((item) => item.id === templateId)!} onBack={() => setTemplateId(null)} onAddExercise={state.addExercise} onRemoveExercise={state.removeExercise} onUpdateExercise={state.updateExercise} onRenameTemplate={state.updateTemplateName} />}
    {activeTab === "workout" && <WorkoutPage templates={state.templates} sessions={state.sessions} activeSession={activeSession} onStart={state.startSession} onAddSet={state.addSet} onUpdateSet={state.updateSet} onAddCustomExercise={state.addCustomExercise} onToggleExerciseSkipped={state.toggleExerciseSkipped} onFinish={state.finishSession} />}
    {activeTab === "history" && <HistoryPage sessions={state.sessions} templates={state.templates} selectedSession={state.sessions.find((item) => item.id === sessionId) ?? null} onSelectSession={setSessionId} />}
    {activeTab === "settings" && <SettingsPage isPersistent={state.isPersistent} onReset={state.resetData} />}
  </main><BottomNav active={activeTab} onChange={(tab) => { setActiveTab(tab); if (tab !== "templates") setTemplateId(null); if (tab !== "history") setSessionId(null); }} /></div>;
};
