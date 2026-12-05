import type { DraftChanges } from "../models/editor";
import type { DraftStore } from "../services/types";

/** What the editor's status bar shows (docs/specs/04-web-app.md section 2.5 rule 5). */
export type SaveStatus =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "saving" }
  | { kind: "saved"; at: number }
  | { kind: "offline" }
  | { kind: "error"; message: string }
  | { kind: "conflict"; serverRevision: number };

export interface SavedRevision {
  id: string;
  revision: number;
  lastModifiedTimestamp: number;
}

export interface AutosaverOptions {
  /** Undefined until the first save creates the letter. */
  letterId: string | undefined;
  revision: number;
  /** Creates the letter when `id` is undefined, else saves the changes at `expectedRevision`. */
  save(
    id: string | undefined,
    changes: DraftChanges,
    expectedRevision: number,
  ): Promise<SavedRevision>;
  drafts: DraftStore;
  onStatus(status: SaveStatus): void;
  delayMs?: number;
  isOnline?: () => boolean;
  now?: () => number;
}

/** The key a letter not yet created keeps its offline draft under. */
export const NEW_DRAFT_KEY = "new";

const conflictRevision = (error: unknown): number | undefined => {
  const candidate = error as { code?: unknown; details?: { revision?: unknown } } | null;
  return candidate?.code === "REVISION_CONFLICT" && typeof candidate.details?.revision === "number"
    ? candidate.details.revision
    : undefined;
};

/* fetch rejects with a TypeError when the network is unreachable. */
const isNetworkFailure = (error: unknown): boolean => error instanceof TypeError;

export interface Autosaver {
  change(changes: DraftChanges): void;
  /** Saves now, as on blur, unless a save is running, after which it saves again. */
  flush(): Promise<void>;
  /** After a conflict: keep this device's version, or take the saved one. */
  resolve(keep: "mine" | "theirs", serverRevision: number): Promise<void>;
  letterId(): string | undefined;
  revision(): number;
  hasPending(): boolean;
  dispose(): void;
}

/**
 * Saves 2 seconds after the last change with the revision it last saw. Offline,
 * the changes go to the draft store and wait for `flush`; a conflict holds them
 * until the user picks a version.
 */
export function createAutosaver(options: AutosaverOptions): Autosaver {
  const delay = options.delayMs ?? 2000;
  const online = options.isOnline ?? (() => navigator.onLine);
  const now = options.now ?? Date.now;
  let id = options.letterId;
  let revision = options.revision;
  let pending: DraftChanges = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | undefined;
  let blocked = false;
  const draftKey = (): string => id ?? NEW_DRAFT_KEY;
  const hasPending = (): boolean => Object.keys(pending).length > 0;
  const clearTimer = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };

  async function attempt(): Promise<void> {
    const sending = pending;
    pending = {};
    options.onStatus({ kind: "saving" });
    try {
      const saved = await options.save(id, sending, revision);
      const previousKey = draftKey();
      id = saved.id;
      revision = saved.revision;
      await options.drafts.remove(previousKey);
      options.onStatus({ kind: "saved", at: saved.lastModifiedTimestamp });
    } catch (error: unknown) {
      pending = { ...sending, ...pending };
      const serverRevision = conflictRevision(error);
      if (serverRevision !== undefined) {
        blocked = true;
        options.onStatus({ kind: "conflict", serverRevision });
      } else if (isNetworkFailure(error) || !online()) {
        await options.drafts.put({
          letterId: draftKey(),
          baseRevision: revision,
          changes: pending,
          savedAt: now(),
        });
        options.onStatus({ kind: "offline" });
      } else {
        options.onStatus({
          kind: "error",
          message: error instanceof Error ? error.message : "The letter did not save.",
        });
      }
    }
  }

  async function flush(): Promise<void> {
    clearTimer();
    if (running !== undefined) {
      await running;
      if (!hasPending() || blocked) return;
    }
    if (!hasPending() || blocked) return;
    running = attempt();
    try {
      await running;
    } finally {
      running = undefined;
    }
  }

  return {
    change(changes) {
      pending = { ...pending, ...changes };
      if (blocked) return;
      options.onStatus({ kind: "pending" });
      clearTimer();
      timer = setTimeout(() => {
        void flush();
      }, delay);
    },
    flush,
    async resolve(keep, serverRevision) {
      blocked = false;
      revision = serverRevision;
      if (keep === "theirs") {
        pending = {};
        await options.drafts.remove(draftKey());
        options.onStatus({ kind: "idle" });
        return;
      }
      await flush();
    },
    letterId: () => id,
    revision: () => revision,
    hasPending,
    dispose: clearTimer,
  };
}
