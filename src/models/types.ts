export type Exercise = {
  id: string;
  name: string;
  defaultSets: number;
};

export type Template = {
  id: string;
  name: string;
  exercises: Exercise[];
};

export type SetEntry = {
  id: string;
  weight: string;
  reps: string;
  note: string;
};

export type SessionExercise = {
  id: string;
  exerciseId: string;
  sets: SetEntry[];
};

export type Session = {
  id: string;
  templateId: string;
  startedAt: string;
  finishedAt?: string;
  exercises: SessionExercise[];
};
