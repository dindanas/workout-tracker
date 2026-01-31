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
  const [activeTab, setActiveTab] = useState<TabKey>("workout");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const {
    templates,
    sessions,
    activeSessionId,
    addTemplate,
    updateTemplateName,
    addExercise,
    removeExercise,
    updateExercise,
    startSession,
    addSet,
    updateSet,
    addCustomExercise,
    toggleExerciseSkipped,
    finishSession
  } = useAppState();

  const activeSession = sessions.find((session) => session.id === activeSessionId) ?? null;
  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId) ?? null;
  const selectedSession = sessions.find((session) => session.id === selectedSessionId) ?? null;

  return (
    <div className="app-shell">
      <main className="content">
        {activeTab === "templates" && !selectedTemplate && (
          <TemplatesPage
            templates={templates}
            onSelect={setSelectedTemplateId}
            onCreateTemplate={(name) => {
              const newId = addTemplate(name);
              setSelectedTemplateId(newId);
            }}
          />
        )}
        {activeTab === "templates" && selectedTemplate && (
          <TemplateEditorPage
            template={selectedTemplate}
            onBack={() => setSelectedTemplateId(null)}
            onAddExercise={addExercise}
            onRemoveExercise={removeExercise}
            onUpdateExercise={updateExercise}
            onRenameTemplate={updateTemplateName}
          />
        )}
        {activeTab === "workout" && (
          <WorkoutPage
            templates={templates}
            sessions={sessions}
            activeSession={activeSession}
            onStart={startSession}
            onAddSet={addSet}
            onUpdateSet={updateSet}
            onAddCustomExercise={addCustomExercise}
            onToggleExerciseSkipped={toggleExerciseSkipped}
            onFinish={finishSession}
          />
        )}
        {activeTab === "history" && (
          <HistoryPage
            sessions={sessions}
            templates={templates}
            selectedSession={selectedSession}
            onSelectSession={setSelectedSessionId}
          />
        )}
        {activeTab === "settings" && <SettingsPage />}
      </main>
      <BottomNav
        active={activeTab}
        onChange={(tab) => {
          setActiveTab(tab);
          if (tab !== "templates") {
            setSelectedTemplateId(null);
          }
          if (tab !== "history") {
            setSelectedSessionId(null);
          }
        }}
      />
    </div>
  );
};
