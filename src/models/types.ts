export type Exercise = { id: string; name: string; defaultSets: number };
export type Template = { id: string; name: string; exercises: Exercise[] };
export type SetEntry = { id: string; weight: string; reps: string; note: string };
export type SessionExercise = { id: string; exerciseId: string; name: string; sets: SetEntry[]; isSkipped: boolean };
export type Session = { id: string; templateId: string; templateName: string; sessionDate: string; startedAt: string; finishedAt?: string; exercises: SessionExercise[] };
export type StoredAppState = { version: 1; templates: Template[]; sessions: Session[]; activeSessionId: string | null };
