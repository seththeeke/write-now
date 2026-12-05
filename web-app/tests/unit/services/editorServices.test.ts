import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { browserTools, PhotoError } from "../../../src/letter/photos";
import { createIndexedDbDrafts } from "../../../src/services/live/indexedDbDrafts";
import { createLiveCatalogService } from "../../../src/services/live/liveCatalogService";
import {
  createLiveLetterService,
  createLiveUploadService,
  xhrPostForm,
} from "../../../src/services/live/liveLetterService";
import {
  createMemoryDrafts,
  createMemoryUploads,
  previewOf,
} from "../../../src/services/memory/memoryLetterService";
import { createMemoryLibrary } from "../../../src/services/memory/memoryLibraryService";
import { jsonResponse } from "../support/render";

const content = {
  version: 1 as const,
  blocks: [{ type: "paragraph" as const, align: "LEFT" as const, runs: [{ text: "Hi" }] }],
};
const letter = {
  id: "l1",
  accountId: "a",
  isAuthor: true,
  title: "",
  content,
  fontFamily: "Caveat",
  revision: 0,
  createdTimestamp: 1,
  lastModifiedTimestamp: 1,
  share: { shareType: "DRAFT", authorization: "PRIVATE", locked: false },
  imageUrls: {},
};
const auth = () => Promise.resolve({});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("live letter services", () => {
  it("gets, creates, saves and deletes letters, and reads the font catalog", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? "GET"} ${url}`);
        if (url.endsWith("/v1/fonts")) return Promise.resolve(jsonResponse(200, { fonts: [] }));
        if (init?.method === "DELETE") return Promise.resolve(new Response(null, { status: 204 }));
        if (init?.method === "PATCH")
          return Promise.resolve(jsonResponse(200, { revision: 1, lastModifiedTimestamp: 2 }));
        if (init?.method === "PUT")
          return Promise.resolve(
            jsonResponse(409, {
              error: { code: "REVISION_CONFLICT", message: "x", details: { revision: 3 } },
            }),
          );
        return Promise.resolve(jsonResponse(200, letter));
      }),
    );
    const service = createLiveLetterService("https://api", auth);
    await service.get("l1");
    await service.create({ title: "", content, fontFamily: "Caveat" });
    await service.update("l1", { expectedRevision: 0, title: "x" });
    await service.remove("l1");
    await createLiveCatalogService("https://api").fonts();
    expect(calls).toEqual([
      "GET https://api/v1/letters/l1",
      "POST https://api/v1/letters",
      "PATCH https://api/v1/letters/l1",
      "DELETE https://api/v1/letters/l1",
      "GET https://api/v1/fonts",
    ]);
  });

  it("uploads through a ticket with progress", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(201, {
            uploadId: "u1",
            url: "https://b",
            fields: { key: "k" },
            expiresAt: 1,
          }),
        ),
      ),
    );
    const post = vi.fn((_ticket: unknown, _file: Blob, progress: (f: number) => void) => {
      progress(0.5);
      return Promise.resolve();
    });
    const progress = vi.fn();
    const id = await createLiveUploadService("https://api", auth, post).upload(
      new Blob(["x"], { type: "image/png" }),
      progress,
    );
    expect(id).toBe("u1");
    expect(progress.mock.calls.map((call) => call[0] as number)).toEqual([0, 0.5, 1]);
  });

  it("posts the form with XMLHttpRequest, reporting progress and failures", async () => {
    const sent: XhrDouble[] = [];
    class XhrDouble {
      status = 204;
      upload: {
        onprogress:
          ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null;
      } = { onprogress: null };
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      body: FormData | undefined;
      open(): void {}
      send(body: FormData): void {
        this.body = body;
        sent.push(this);
      }
    }
    vi.stubGlobal("XMLHttpRequest", XhrDouble);
    const ticket = { uploadId: "u", url: "https://b", fields: { key: "k" }, expiresAt: 1 };
    const progress = vi.fn();
    const ok = xhrPostForm(ticket, new Blob(["x"]), progress);
    sent[0]?.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
    sent[0]?.upload.onprogress?.({ lengthComputable: false, loaded: 0, total: 0 });
    sent[0]?.onload?.();
    await ok;
    expect(progress).toHaveBeenCalledWith(0.25);
    expect(sent[0]?.body?.get("key")).toBe("k");
    const rejected = xhrPostForm(ticket, new Blob(["x"]), progress);
    (sent[1] as XhrDouble).status = 403;
    sent[1]?.onload?.();
    await expect(rejected).rejects.toThrow("did not upload");
    const offline = xhrPostForm(ticket, new Blob(["x"]), progress);
    sent[2]?.onerror?.();
    await expect(offline).rejects.toThrow("connection");
  });
});

describe("draft stores", () => {
  it("keeps drafts in IndexedDB by letter id", async () => {
    const drafts = createIndexedDbDrafts(new IDBFactory());
    const draft = { letterId: "l1", baseRevision: 2, changes: { title: "x" }, savedAt: 1 };
    await drafts.put(draft);
    expect(await drafts.get("l1")).toEqual(draft);
    await drafts.remove("l1");
    expect(await drafts.get("l1")).toBeUndefined();
    vi.stubGlobal("indexedDB", new IDBFactory());
    const global = createIndexedDbDrafts();
    await global.put(draft);
    expect(await global.get("l1")).toEqual(draft);
    const memory = createMemoryDrafts();
    await memory.put(draft);
    expect(await memory.get("l1")).toEqual(draft);
  });

  it("reports a database that will not open, and a failed request", async () => {
    const failingOpen = {
      open: () => {
        const request: { onerror?: () => void; error: Error | null } = { error: null };
        setTimeout(() => request.onerror?.(), 0);
        return request;
      },
    } as unknown as globalThis.IDBFactory;
    await expect(createIndexedDbDrafts(failingOpen).get("x")).rejects.toThrow("did not open");
    const store = {
      get: () => {
        const request: { onerror?: () => void; error: Error | null } = { error: null };
        setTimeout(() => request.onerror?.(), 0);
        return request;
      },
    };
    const db = { transaction: () => ({ objectStore: () => store }) };
    const broken = {
      open: () => {
        const request: { onsuccess?: () => void; result: unknown } = { result: db };
        setTimeout(() => request.onsuccess?.(), 0);
        return request;
      },
    } as unknown as globalThis.IDBFactory;
    await expect(createIndexedDbDrafts(broken).get("x")).rejects.toThrow("draft store failed");
  });
});

describe("memory letters", () => {
  it("creates, files, saves, refuses stale saves and deletes, keeping the library's cards in step", async () => {
    const { letters, library } = createMemoryLibrary({
      currentUser: () => Promise.resolve({ id: "dev-author", email: "a@x.co" }),
    });
    const created = await letters.create({
      title: "T",
      content,
      fontFamily: "Caveat",
      stationeryKey: "alphabet/A.png",
      folderId: "folder-family",
    });
    expect(
      (await library.letters({ folderId: "folder-family" })).letters.map((card) => card.id),
    ).toContain(created.id);
    await letters.update(created.id, {
      expectedRevision: 0,
      folderId: null,
      stationeryKey: "alphabet/B.png",
    });
    await letters.update(created.id, { expectedRevision: 1, folderId: "folder-thanks", content });
    await expect(
      letters.update(created.id, { expectedRevision: 0, title: "x" }),
    ).rejects.toMatchObject({
      code: "REVISION_CONFLICT",
      details: { revision: 2 },
    });
    const plain = await letters.create({ title: "", content, fontFamily: "Caveat" });
    await letters.update(plain.id, { expectedRevision: 0, title: "Plain" });
    expect((await letters.get(plain.id)).stationeryKey).toBeUndefined();
    await letters.remove(created.id);
    await expect(letters.get(created.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await letters.get("letter-qr")).content.blocks).toHaveLength(1);
  });

  it("derives previews and keeps uploads without object URLs", async () => {
    expect(
      previewOf({
        version: 1,
        blocks: [
          { type: "list", style: "BULLET", items: [[{ text: "One" }]] },
          { type: "image", attachmentId: "u", alt: "", size: "SMALL" },
          { type: "paragraph", align: "LEFT", runs: [] },
        ],
      }),
    ).toBe("One");
    vi.stubGlobal("URL", { ...URL, createObjectURL: undefined });
    const uploads = createMemoryUploads();
    const id = await uploads.upload(new Blob(["x"]), () => undefined);
    expect(uploads.urls()[id]).toBe("");
  });
});

describe("browser photo tools", () => {
  it("decodes with createImageBitmap and encodes JPEG on a canvas", async () => {
    const drawImage = vi.fn();
    vi.stubGlobal("createImageBitmap", () => Promise.resolve({ width: 4, height: 3 }));
    const decoded = await browserTools.decode(new Blob(["x"]));
    decoded.draw({ drawImage } as unknown as CanvasRenderingContext2D, 4, 3);
    expect(drawImage).toHaveBeenCalled();
    let blob: Blob | null = new Blob(["jpeg"], { type: "image/jpeg" });
    let context: unknown = { drawImage };
    /* encode creates only its canvas while this spy is in place. */
    vi.spyOn(document, "createElement").mockImplementation(() => {
      return {
        getContext: () => context,
        toBlob: (done: (b: Blob | null) => void) => {
          done(blob);
        },
      } as unknown as HTMLCanvasElement;
    });
    expect((await browserTools.encode(4, 3, decoded.draw)).type).toBe("image/jpeg");
    blob = null;
    await expect(browserTools.encode(4, 3, decoded.draw)).rejects.toBeInstanceOf(PhotoError);
    context = null;
    await expect(browserTools.encode(4, 3, decoded.draw)).rejects.toBeInstanceOf(PhotoError);
    vi.restoreAllMocks();
  });
});
