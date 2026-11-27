import { z } from "zod";
import { installProgram } from "../domain/program";
import { compatibleDataSchema } from "../domain/migration";
import {
  dataSchema,
  initialData,
  localDay,
  uid,
  type Data,
} from "../domain/model";
import { transition, type Action } from "../domain/transitions";
export const STORAGE_KEY = "workout-tracker/v2";
const envelopeSchema = z.strictObject({
  revision: z.number().int().nonnegative(),
  writer: z.string(),
  data: compatibleDataSchema,
});
const backupSchema = z.strictObject({
  format: z.literal("workout-tracker-backup"),
  exportedAt: z.iso.datetime(),
  data: compatibleDataSchema,
});
export function exportBackup(data: Data) {
  return JSON.stringify(
    {
      format: "workout-tracker-backup",
      exportedAt: new Date().toISOString(),
      data,
    },
    null,
    2,
  );
}
export function parseBackup(raw: string): Data {
  if (raw.length > 20_000_000)
    throw new Error("Backup is too large (20 MB maximum).");
  return installProgram(backupSchema.parse(JSON.parse(raw)).data);
}
export interface StorageAdapter {
  read(): string | null;
  write(raw: string): void;
  lock<T>(work: () => T | Promise<T>): Promise<T>;
}
export type SaveStatus = "saved" | "unsaved" | "error" | "conflict" | "blocked";
export type StoreState = {
  data: Data | null;
  status: SaveStatus;
  message: string;
  recovery: string | null;
  canUndo: boolean;
};
const message = (error: unknown) =>
  error instanceof Error ? error.message : "Storage is unavailable.";
export class WorkoutStore {
  private state: StoreState;
  private listeners = new Set<() => void>();
  private expected: string | null = null;
  private revision = 0;
  private generation = 0;
  private dirty = false;
  private writer = uid();
  private undoStack: Data[] = [];
  private pending: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private adapter: StorageAdapter) {
    try {
      this.expected = adapter.read();
      if (this.expected) {
        const saved = envelopeSchema.parse(JSON.parse(this.expected));
        this.revision = saved.revision;
        this.state = {
          data: installProgram(saved.data),
          status: "saved",
          message: "Saved locally",
          recovery: null,
          canUndo: false,
        };
      } else {
        this.state = {
          data: installProgram(initialData()),
          status: "unsaved",
          message: "Preparing local storage…",
          recovery: null,
          canUndo: false,
        };
        this.dirty = true;
      }
    } catch (error) {
      this.state = {
        data: null,
        status: "blocked",
        message: `Your stored data could not be opened. ${message(error)}`,
        recovery: this.expected,
        canUndo: false,
      };
    }
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private emit(patch: Partial<StoreState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  private remember() {
    if (this.state.data)
      this.undoStack = [...this.undoStack.slice(-19), this.state.data];
  }
  dispatch = (action: Action) => {
    if (!this.state.data)
      throw new Error("Recover or replace the stored data first.");
    const time = new Date();
    const next = transition(this.state.data, action, {
      now: time.toISOString(),
      day: localDay(time),
      seed: uid(),
    });
    this.remember();
    this.generation++;
    this.dirty = true;
    const conflict = this.state.status === "conflict";
    this.emit({
      data: next,
      status: conflict ? "conflict" : "unsaved",
      message: conflict ? this.state.message : "Saving…",
      canUndo: true,
    });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flush();
    }, 180);
  };
  undo = () => {
    const previous = this.undoStack.pop();
    if (!previous) return;
    this.generation++;
    this.dirty = true;
    this.emit({
      data: previous,
      status: "unsaved",
      message: "Saving undo…",
      canUndo: !!this.undoStack.length,
    });
    void this.flush();
  };
  flush = (): Promise<boolean> => {
    clearTimeout(this.timer);
    if (this.pending) return this.pending;
    if (!this.dirty) return Promise.resolve(this.state.status === "saved");
    if (!this.state.data || this.state.status === "blocked")
      return Promise.resolve(false);
    this.pending = this.persistLoop().finally(() => {
      this.pending = null;
    });
    return this.pending;
  };
  private async persistLoop(): Promise<boolean> {
    while (this.dirty && this.state.data) {
      const generation = this.generation;
      const data = this.state.data;
      try {
        await this.adapter.lock(() => {
          if (this.adapter.read() !== this.expected)
            throw new Error("CONFLICT");
          const raw = JSON.stringify({
            revision: this.revision + 1,
            writer: this.writer,
            data,
          });
          this.adapter.write(raw);
          this.expected = raw;
          this.revision++;
        });
        this.dirty = generation !== this.generation;
        if (!this.dirty)
          this.emit({ status: "saved", message: "Saved locally" });
      } catch (error) {
        const conflict = message(error) === "CONFLICT";
        this.emit({
          status: conflict ? "conflict" : "error",
          message: conflict
            ? "Another tab changed this log. Your edits are kept here. Export them before loading the other tab’s version."
            : `Not saved: ${message(error)} Your edits are kept in this tab. Retry or export before closing.`,
        });
        return false;
      }
    }
    return true;
  }
  externalChange = () => {
    try {
      const raw = this.adapter.read();
      if (raw === this.expected) return;
      if (this.dirty) {
        this.emit({
          status: "conflict",
          message:
            "Another tab changed this log. Export your edits or load the other tab’s version.",
        });
        return;
      }
      this.loadRemote();
    } catch (error) {
      this.emit({ status: "error", message: message(error) });
    }
  };
  loadRemote = () => {
    try {
      const raw = this.adapter.read();
      if (!raw)
        throw new Error(
          "Stored log was removed. Export your current log before replacing it.",
        );
      const saved = envelopeSchema.parse(JSON.parse(raw));
      clearTimeout(this.timer);
      this.expected = raw;
      this.revision = saved.revision;
      this.dirty = false;
      this.undoStack = [];
      this.generation++;
      this.emit({
        data: installProgram(saved.data),
        status: "saved",
        message: "Loaded the saved log",
        canUndo: false,
        recovery: null,
      });
    } catch (error) {
      this.emit({
        status: "conflict",
        message: `Could not load the other version. ${message(error)}`,
      });
    }
  };
  // Validate and write first. Failed/interrupted replacements leave memory and storage intact.
  replace = async (candidate: Data): Promise<boolean> => {
    const data = dataSchema.parse(installProgram(dataSchema.parse(candidate)));
    if (this.pending) await this.pending;
    try {
      await this.adapter.lock(() => {
        if (this.adapter.read() !== this.expected) throw new Error("CONFLICT");
        const raw = JSON.stringify({
          revision: this.revision + 1,
          writer: this.writer,
          data,
        });
        this.adapter.write(raw);
        this.expected = raw;
        this.revision++;
      });
      clearTimeout(this.timer);
      this.generation++;
      this.dirty = false;
      this.undoStack = [];
      this.emit({
        data,
        status: "saved",
        message: "Replacement saved locally",
        recovery: null,
        canUndo: false,
      });
      return true;
    } catch (error) {
      const conflict = message(error) === "CONFLICT";
      if (this.state.data) this.dirty = true;
      this.emit({
        message: conflict
          ? "Replacement was not applied: another tab changed the log. Export this tab’s edits or load the saved version."
          : `Replacement was not applied. ${message(error)}`,
        status: this.state.data ? (conflict ? "conflict" : "error") : "blocked",
      });
      return false;
    }
  };
}
export function browserAdapter(): StorageAdapter {
  return {
    read: () => localStorage.getItem(STORAGE_KEY),
    write: (raw) => localStorage.setItem(STORAGE_KEY, raw),
    lock: async (work) => {
      if (!navigator.locks)
        throw new Error(
          "This browser cannot coordinate safe writes between tabs. Use current Safari/Chrome, or export this draft.",
        );
      return navigator.locks.request(STORAGE_KEY, work);
    },
  };
}
export function download(filename: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
