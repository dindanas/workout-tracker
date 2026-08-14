import React, { createContext, useContext, useMemo, useState } from "react";
import type { Exercise, Session, SetEntry, SessionExercise, StoredAppState, Template } from "../models/types";

const STORAGE_KEY = "workout-tracker/state-v1";
const makeId = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const blankSet = (): SetEntry => ({ id: makeId(), weight: "", reps: "", note: "" });
const starters = (): Template[] => [
  { id: makeId(), name: "Push", exercises: [{ id: makeId(), name: "Bench Press", defaultSets: 3 }, { id: makeId(), name: "Overhead Press", defaultSets: 3 }, { id: makeId(), name: "Tricep Pushdown", defaultSets: 2 }] },
  { id: makeId(), name: "Pull", exercises: [{ id: makeId(), name: "Deadlift", defaultSets: 3 }, { id: makeId(), name: "Lat Pulldown", defaultSets: 3 }, { id: makeId(), name: "Bicep Curl", defaultSets: 2 }] },
  { id: makeId(), name: "Legs", exercises: [{ id: makeId(), name: "Squat", defaultSets: 3 }, { id: makeId(), name: "Leg Press", defaultSets: 3 }, { id: makeId(), name: "Calf Raise", defaultSets: 2 }] }
];
const buildExercise = (exercise: Exercise): SessionExercise => ({ id: makeId(), exerciseId: exercise.id, name: exercise.name, isSkipped: false, sets: Array.from({ length: Math.max(1, exercise.defaultSets) }, blankSet) });
const isStoredState = (value: unknown): value is StoredAppState => !!value && typeof value === "object" && (value as StoredAppState).version === 1 && Array.isArray((value as StoredAppState).templates) && Array.isArray((value as StoredAppState).sessions);
const load = (): StoredAppState => { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"); if (isStoredState(value)) return value; } catch { /* start fresh if storage is unavailable or corrupted */ } return { version: 1, templates: starters(), sessions: [], activeSessionId: null }; };

export type AppState = {
  templates: Template[]; sessions: Session[]; activeSessionId: string | null; isPersistent: boolean;
  addTemplate: (name: string) => string; updateTemplateName: (templateId: string, name: string) => void; addExercise: (templateId: string) => void; removeExercise: (templateId: string, exerciseId: string) => void; updateExercise: (templateId: string, exerciseId: string, updates: Partial<Exercise>) => void;
  startSession: (templateId: string, date: string) => void; addSet: (sessionId: string, exerciseId: string) => void; updateSet: (sessionId: string, exerciseId: string, setId: string, updates: Partial<SetEntry>) => void; addCustomExercise: (sessionId: string, name: string) => void; toggleExerciseSkipped: (sessionId: string, exerciseId: string) => void; finishSession: (sessionId: string) => void; resetData: () => void;
};
const Context = createContext<AppState | null>(null);
export const AppStateProvider = ({ children }: { children: React.ReactNode }) => {
  const [initial] = useState(load); const [templates, setTemplates] = useState(initial.templates); const [sessions, setSessions] = useState(initial.sessions); const [activeSessionId, setActiveSessionId] = useState(initial.activeSessionId); const [isPersistent, setIsPersistent] = useState(true);
  const persist = (nextTemplates: Template[], nextSessions: Session[], nextActive: string | null) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, templates: nextTemplates, sessions: nextSessions, activeSessionId: nextActive } satisfies StoredAppState)); setIsPersistent(true); } catch { setIsPersistent(false); } };
  const changeTemplates = (fn: (current: Template[]) => Template[]) => setTemplates((current) => { const next = fn(current); persist(next, sessions, activeSessionId); return next; });
  const changeSessions = (fn: (current: Session[]) => Session[]) => setSessions((current) => { const next = fn(current); persist(templates, next, activeSessionId); return next; });
  const addTemplate = (name: string) => { const template = { id: makeId(), name, exercises: [] }; changeTemplates((current) => [template, ...current]); return template.id; };
  const updateTemplateName = (id: string, name: string) => changeTemplates((current) => current.map((item) => item.id === id ? { ...item, name } : item));
  const addExercise = (id: string) => changeTemplates((current) => current.map((item) => item.id === id ? { ...item, exercises: [...item.exercises, { id: makeId(), name: "New Exercise", defaultSets: 3 }] } : item));
  const removeExercise = (id: string, exerciseId: string) => changeTemplates((current) => current.map((item) => item.id === id ? { ...item, exercises: item.exercises.filter((exercise) => exercise.id !== exerciseId) } : item));
  const updateExercise = (id: string, exerciseId: string, updates: Partial<Exercise>) => changeTemplates((current) => current.map((item) => item.id === id ? { ...item, exercises: item.exercises.map((exercise) => exercise.id === exerciseId ? { ...exercise, ...updates } : exercise) } : item));
  const startSession = (templateId: string, sessionDate: string) => { const template = templates.find((item) => item.id === templateId); if (!template) return; const session: Session = { id: makeId(), templateId, templateName: template.name, sessionDate, startedAt: new Date().toISOString(), exercises: template.exercises.map(buildExercise) }; const next = [session, ...sessions]; setSessions(next); setActiveSessionId(session.id); persist(templates, next, session.id); };
  const updateSession = (id: string, fn: (session: Session) => Session) => changeSessions((current) => current.map((item) => item.id === id ? fn(item) : item));
  const addSet = (id: string, exerciseId: string) => updateSession(id, (session) => ({ ...session, exercises: session.exercises.map((exercise) => exercise.exerciseId === exerciseId ? { ...exercise, sets: [...exercise.sets, blankSet()] } : exercise) }));
  const updateSet = (id: string, exerciseId: string, setId: string, updates: Partial<SetEntry>) => updateSession(id, (session) => ({ ...session, exercises: session.exercises.map((exercise) => exercise.exerciseId === exerciseId ? { ...exercise, sets: exercise.sets.map((set) => set.id === setId ? { ...set, ...updates } : set) } : exercise) }));
  const addCustomExercise = (id: string, name: string) => updateSession(id, (session) => ({ ...session, exercises: [...session.exercises, { id: makeId(), exerciseId: makeId(), name, isSkipped: false, sets: [blankSet()] }] }));
  const toggleExerciseSkipped = (id: string, exerciseId: string) => updateSession(id, (session) => ({ ...session, exercises: session.exercises.map((exercise) => exercise.exerciseId === exerciseId ? { ...exercise, isSkipped: !exercise.isSkipped } : exercise) }));
  const finishSession = (id: string) => { const next = sessions.map((item) => item.id === id ? { ...item, finishedAt: new Date().toISOString() } : item); setSessions(next); setActiveSessionId(null); persist(templates, next, null); };
  const resetData = () => { const next = starters(); setTemplates(next); setSessions([]); setActiveSessionId(null); persist(next, [], null); };
  const value = useMemo(() => ({ templates, sessions, activeSessionId, isPersistent, addTemplate, updateTemplateName, addExercise, removeExercise, updateExercise, startSession, addSet, updateSet, addCustomExercise, toggleExerciseSkipped, finishSession, resetData }), [templates, sessions, activeSessionId, isPersistent]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
};
export const useAppState = () => { const value = useContext(Context); if (!value) throw new Error("useAppState must be used within AppStateProvider"); return value; };
