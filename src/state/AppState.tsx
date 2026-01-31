import React, { createContext, useContext, useMemo, useState } from "react";
import type { Exercise, Session, SetEntry, Template } from "../models/types";

const makeId = () => crypto.randomUUID();

const starterTemplates: Template[] = [
  {
    id: makeId(),
    name: "Push",
    exercises: [
      { id: makeId(), name: "Bench Press", defaultSets: 3 },
      { id: makeId(), name: "Overhead Press", defaultSets: 3 },
      { id: makeId(), name: "Tricep Pushdown", defaultSets: 2 }
    ]
  },
  {
    id: makeId(),
    name: "Pull",
    exercises: [
      { id: makeId(), name: "Deadlift", defaultSets: 3 },
      { id: makeId(), name: "Lat Pulldown", defaultSets: 3 },
      { id: makeId(), name: "Bicep Curl", defaultSets: 2 }
    ]
  },
  {
    id: makeId(),
    name: "Legs",
    exercises: [
      { id: makeId(), name: "Squat", defaultSets: 3 },
      { id: makeId(), name: "Leg Press", defaultSets: 3 },
      { id: makeId(), name: "Calf Raise", defaultSets: 2 }
    ]
  }
];

const blankSet = (): SetEntry => ({ id: makeId(), weight: "", reps: "", note: "" });

export type AppState = {
  templates: Template[];
  sessions: Session[];
  activeSessionId: string | null;
  updateTemplate: (template: Template) => void;
  addExercise: (templateId: string) => void;
  removeExercise: (templateId: string, exerciseId: string) => void;
  updateExercise: (templateId: string, exerciseId: string, updates: Partial<Exercise>) => void;
  startSession: (templateId: string) => void;
  addSet: (sessionId: string, exerciseId: string) => void;
  updateSet: (
    sessionId: string,
    exerciseId: string,
    setId: string,
    updates: Partial<SetEntry>
  ) => void;
  finishSession: (sessionId: string) => void;
  clearActiveSession: () => void;
};

const AppStateContext = createContext<AppState | null>(null);

export const AppStateProvider = ({ children }: { children: React.ReactNode }) => {
  const [templates, setTemplates] = useState<Template[]>(starterTemplates);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const updateTemplate = (updated: Template) => {
    setTemplates((prev) => prev.map((template) => (template.id === updated.id ? updated : template)));
  };

  const addExercise = (templateId: string) => {
    setTemplates((prev) =>
      prev.map((template) => {
        if (template.id !== templateId) return template;
        const newExercise: Exercise = { id: makeId(), name: "New Exercise", defaultSets: 3 };
        return { ...template, exercises: [...template.exercises, newExercise] };
      })
    );
  };

  const removeExercise = (templateId: string, exerciseId: string) => {
    setTemplates((prev) =>
      prev.map((template) =>
        template.id === templateId
          ? { ...template, exercises: template.exercises.filter((exercise) => exercise.id !== exerciseId) }
          : template
      )
    );
  };

  const updateExercise = (templateId: string, exerciseId: string, updates: Partial<Exercise>) => {
    setTemplates((prev) =>
      prev.map((template) => {
        if (template.id !== templateId) return template;
        return {
          ...template,
          exercises: template.exercises.map((exercise) =>
            exercise.id === exerciseId ? { ...exercise, ...updates } : exercise
          )
        };
      })
    );
  };

  const startSession = (templateId: string) => {
    const template = templates.find((item) => item.id === templateId);
    if (!template) return;
    const session: Session = {
      id: makeId(),
      templateId: template.id,
      startedAt: new Date().toISOString(),
      exercises: template.exercises.map((exercise) => ({
        id: makeId(),
        exerciseId: exercise.id,
        sets: Array.from({ length: Math.max(1, exercise.defaultSets) }, () => blankSet())
      }))
    };
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
  };

  const addSet = (sessionId: string, exerciseId: string) => {
    setSessions((prev) =>
      prev.map((session) => {
        if (session.id !== sessionId) return session;
        return {
          ...session,
          exercises: session.exercises.map((exercise) =>
            exercise.exerciseId === exerciseId
              ? { ...exercise, sets: [...exercise.sets, blankSet()] }
              : exercise
          )
        };
      })
    );
  };

  const updateSet = (
    sessionId: string,
    exerciseId: string,
    setId: string,
    updates: Partial<SetEntry>
  ) => {
    setSessions((prev) =>
      prev.map((session) => {
        if (session.id !== sessionId) return session;
        return {
          ...session,
          exercises: session.exercises.map((exercise) => {
            if (exercise.exerciseId !== exerciseId) return exercise;
            return {
              ...exercise,
              sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...updates } : set))
            };
          })
        };
      })
    );
  };

  const finishSession = (sessionId: string) => {
    setSessions((prev) =>
      prev.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              finishedAt: new Date().toISOString()
            }
          : session
      )
    );
    setActiveSessionId(null);
  };

  const clearActiveSession = () => setActiveSessionId(null);

  const value = useMemo(
    () => ({
      templates,
      sessions,
      activeSessionId,
      updateTemplate,
      addExercise,
      removeExercise,
      updateExercise,
      startSession,
      addSet,
      updateSet,
      finishSession,
      clearActiveSession
    }),
    [templates, sessions, activeSessionId]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export const useAppState = () => {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return context;
};
