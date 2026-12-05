import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createAutosaver,
  NEW_DRAFT_KEY,
  type AutosaverOptions,
  type SaveStatus,
} from "../../../src/hooks/autosave";
import { createMemoryDrafts } from "../../../src/services/memory/memoryLetterService";

const content = (text: string) => ({
  version: 1 as const,
  blocks: [{ type: "paragraph" as const, align: "LEFT" as const, runs: [{ text }] }],
});

function setup(overrides: Partial<AutosaverOptions> = {}) {
  const statuses: SaveStatus[] = [];
  const drafts = createMemoryDrafts();
  let serverRevision = 3;
  const save = vi.fn((id: string | undefined, _changes: unknown, expected: number) => {
    if (expected !== serverRevision) {
      return Promise.reject(
        Object.assign(new Error("conflict"), {
          code: "REVISION_CONFLICT",
          details: { revision: serverRevision },
        }),
      );
    }
    serverRevision += 1;
    return Promise.resolve({
      id: id ?? "created",
      revision: serverRevision,
      lastModifiedTimestamp: 1000,
    });
  });
  const saver = createAutosaver({
    letterId: "l1",
    revision: 3,
    save,
    drafts,
    onStatus: (status) => statuses.push(status),
    isOnline: () => true,
    now: () => 5,
    ...overrides,
  });
  return {
    saver,
    save,
    drafts,
    statuses,
    bump: () => {
      serverRevision += 1;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("autosave", () => {
  it("saves 2 seconds after the last change, merging changes, with the revision it saw", async () => {
    const { saver, save, statuses } = setup();
    saver.change({ title: "A" });
    await vi.advanceTimersByTimeAsync(1500);
    saver.change({ content: content("Hello") });
    await vi.advanceTimersByTimeAsync(1999);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledWith("l1", { title: "A", content: content("Hello") }, 3);
    expect(statuses.at(-1)).toEqual({ kind: "saved", at: 1000 });
    expect(saver.revision()).toBe(4);
    expect(saver.hasPending()).toBe(false);
  });

  it("saves at once on flush, and does nothing with no changes", async () => {
    const { saver, save } = setup();
    await saver.flush();
    expect(save).not.toHaveBeenCalled();
    saver.change({ title: "B" });
    await saver.flush();
    expect(save).toHaveBeenCalledTimes(1);
    saver.dispose();
  });

  it("queues changes made while a save runs and sends them after", async () => {
    let release: () => void = () => undefined;
    const { saver, save } = setup();
    save.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            resolve({ id: "l1", revision: 4, lastModifiedTimestamp: 1 });
          };
        }),
    );
    saver.change({ title: "first" });
    const first = saver.flush();
    saver.change({ title: "second" });
    const second = saver.flush();
    release();
    await first;
    await second;
    expect(save).toHaveBeenLastCalledWith("l1", { title: "second" }, 4);
  });

  it("creates a new letter on its first save and moves its draft key", async () => {
    const { saver, save, drafts } = setup({ letterId: undefined, revision: 0 });
    await drafts.put({ letterId: NEW_DRAFT_KEY, baseRevision: 0, changes: {}, savedAt: 1 });
    saver.change({ title: "New" });
    save.mockResolvedValueOnce({ id: "created", revision: 0, lastModifiedTimestamp: 9 });
    await saver.flush();
    expect(save).toHaveBeenCalledWith(undefined, { title: "New" }, 0);
    expect(saver.letterId()).toBe("created");
    expect(await drafts.get(NEW_DRAFT_KEY)).toBeUndefined();
  });

  it("keeps changes on the device when offline and sends them on the next flush", async () => {
    let up = false;
    const { saver, save, drafts, statuses } = setup({ isOnline: () => up });
    save.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    saver.change({ title: "Offline" });
    await saver.flush();
    expect(statuses.at(-1)).toEqual({ kind: "offline" });
    expect(await drafts.get("l1")).toEqual({
      letterId: "l1",
      baseRevision: 3,
      changes: { title: "Offline" },
      savedAt: 5,
    });
    up = true;
    await saver.flush();
    expect(save).toHaveBeenLastCalledWith("l1", { title: "Offline" }, 3);
    expect(await drafts.get("l1")).toBeUndefined();
  });

  it("treats any failure while offline as offline, and reports other errors", async () => {
    const offline = setup({ isOnline: () => false });
    offline.save.mockRejectedValueOnce(new Error("503"));
    offline.saver.change({ title: "x" });
    await offline.saver.flush();
    expect(offline.statuses.at(-1)).toEqual({ kind: "offline" });
    const failing = setup();
    failing.save.mockRejectedValueOnce(new Error("Server said no."));
    failing.saver.change({ title: "x" });
    await failing.saver.flush();
    expect(failing.statuses.at(-1)).toEqual({ kind: "error", message: "Server said no." });
    failing.save.mockRejectedValueOnce("odd");
    await failing.saver.flush();
    expect(failing.statuses.at(-1)).toEqual({ kind: "error", message: "The letter did not save." });
  });

  it("holds changes on a conflict until the user keeps one version", async () => {
    const { saver, save, statuses, bump } = setup();
    bump();
    saver.change({ title: "Mine" });
    await saver.flush();
    expect(statuses.at(-1)).toEqual({ kind: "conflict", serverRevision: 4 });
    saver.change({ title: "Mine, edited" });
    await vi.advanceTimersByTimeAsync(5000);
    expect(save).toHaveBeenCalledTimes(1);
    await saver.flush();
    expect(save).toHaveBeenCalledTimes(1);
    await saver.resolve("mine", 4);
    expect(save).toHaveBeenLastCalledWith("l1", { title: "Mine, edited" }, 4);

    bump();
    saver.change({ title: "Again" });
    await saver.flush();
    await saver.resolve("theirs", 6);
    expect(saver.hasPending()).toBe(false);
    expect(saver.revision()).toBe(6);
    expect(statuses.at(-1)).toEqual({ kind: "idle" });
  });
});
