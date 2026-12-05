import type { StoredDraft } from "../../models/editor";
import type { LetterContent } from "../../models/letter";
import type { LetterResponse, LetterSummary, ScheduledShare } from "../../models/library";
import { ApiError } from "../live/http";
import type { DraftStore, LetterService, UploadService } from "../types";

/** The plain text of a letter, as the backend derives a preview. */
export const previewOf = (content: LetterContent): string =>
  content.blocks
    .flatMap((block) =>
      block.type === "list"
        ? block.items.map((runs) => runs.map((run) => run.text).join(""))
        : block.type === "image"
          ? []
          : [block.runs.map((run) => run.text).join("")],
    )
    .filter((text) => text.length > 0)
    .join(" ")
    .slice(0, 200);

/** What the memory letter service shares with the memory library: the user's letter cards. */
export interface MemoryLetterStore {
  summaries(): Promise<LetterSummary[]>;
  scheduled(): Promise<ScheduledShare[]>;
  owner(): Promise<string>;
}

/* Memory mode shows a QR placeholder; the stages draw a real code. */
const QR_PLACEHOLDER =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#fff"/><path d="M0 0h3v3H0zM5 0h3v3H5zM0 5h3v3H0zM4 4h1v1H4zM6 6h2v2H6z" fill="#000"/></svg>',
  );

const memoryCode = (): string =>
  Array.from(
    { length: 8 },
    () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)],
  ).join("");

/** Full letters in memory, kept in step with the library's cards. */
export function createMemoryLetterService(
  store: MemoryLetterStore,
  imageUrls: () => Record<string, string>,
): LetterService {
  const full = new Map<string, LetterResponse>();
  let next = 0;
  const find = async (id: string): Promise<{ letter: LetterResponse; card: LetterSummary }> => {
    const card = (await store.summaries()).find((summary) => summary.id === id);
    if (card === undefined) throw new ApiError(404, "NOT_FOUND", "Not found.");
    let letter = full.get(id);
    if (letter === undefined) {
      letter = {
        ...card,
        accountId: await store.owner(),
        isAuthor: true,
        revision: 0,
        content: {
          version: 1,
          blocks: [
            {
              type: "paragraph",
              align: "LEFT",
              runs: [{ text: card.preview }].filter((run) => run.text.length > 0),
            },
          ],
        },
        imageUrls: {},
      };
      full.set(id, letter);
    }
    return { letter, card };
  };
  const withImages = (letter: LetterResponse): LetterResponse => ({
    ...structuredClone(letter),
    imageUrls: imageUrls(),
  });
  const service: LetterService = {
    async get(id) {
      return withImages((await find(id)).letter);
    },
    async create(request) {
      const now = Date.now();
      const letter: LetterResponse = {
        id: `memory-letter-${String((next += 1))}`,
        accountId: await store.owner(),
        isAuthor: true,
        title: request.title,
        content: request.content,
        fontFamily: request.fontFamily,
        ...(request.stationeryKey === undefined ? {} : { stationeryKey: request.stationeryKey }),
        ...(request.folderId === undefined ? {} : { folderId: request.folderId }),
        revision: 0,
        createdTimestamp: now,
        lastModifiedTimestamp: now,
        share: { shareType: "DRAFT", authorization: "PRIVATE", locked: false },
        imageUrls: {},
      };
      full.set(letter.id, letter);
      (await store.summaries()).push({
        id: letter.id,
        title: letter.title,
        preview: previewOf(letter.content),
        fontFamily: letter.fontFamily,
        ...(letter.stationeryKey === undefined ? {} : { stationeryKey: letter.stationeryKey }),
        ...(letter.folderId === undefined ? {} : { folderId: letter.folderId }),
        createdTimestamp: now,
        lastModifiedTimestamp: now,
        share: letter.share,
      });
      return withImages(letter);
    },
    async update(id, request) {
      const { letter, card } = await find(id);
      if (request.expectedRevision !== letter.revision) {
        throw new ApiError(409, "REVISION_CONFLICT", "This letter changed elsewhere.", {
          revision: letter.revision,
        });
      }
      if (request.title !== undefined) letter.title = request.title;
      if (request.content !== undefined) letter.content = request.content;
      if (request.fontFamily !== undefined) letter.fontFamily = request.fontFamily;
      if (request.stationeryKey !== undefined) letter.stationeryKey = request.stationeryKey;
      if (request.folderId === null) delete letter.folderId;
      else if (request.folderId !== undefined) letter.folderId = request.folderId;
      letter.revision += 1;
      letter.lastModifiedTimestamp = Date.now();
      Object.assign(card, {
        title: letter.title,
        fontFamily: letter.fontFamily,
        preview: previewOf(letter.content),
        lastModifiedTimestamp: letter.lastModifiedTimestamp,
        ...(letter.stationeryKey === undefined ? {} : { stationeryKey: letter.stationeryKey }),
      });
      return { revision: letter.revision, lastModifiedTimestamp: letter.lastModifiedTimestamp };
    },
    async share(id, request) {
      const { letter, card } = await find(id);
      const visibility = request.visibility;
      const url = `${window.location.origin}/${visibility === "PUBLIC" ? "view" : "letters"}/${id}`;
      const letterCode = request.mode === "SECRET_CODE" ? memoryCode() : undefined;
      const previous = letter.share.receiverEmail;
      const receiverEmail = request.receiverEmail?.toLowerCase();
      letter.share = {
        shareType: { LINK: "URL", SECRET_CODE: "SECRET_KEY", QR_CODE: "QR_CODE" }[request.mode],
        authorization: visibility,
        ...(receiverEmail === undefined ? {} : { receiverEmail }),
        sentTimestamp: Date.now(),
        locked: letterCode !== undefined,
        ...(letterCode === undefined ? {} : { letterCode }),
      };
      card.share = letter.share;
      return {
        url,
        eventId: `memory-event-${String((next += 1))}`,
        share: letter.share,
        ...(letterCode === undefined ? {} : { letterCode }),
        ...(request.mode === "QR_CODE" ? { qrUrl: QR_PLACEHOLDER } : {}),
        ...(previous !== undefined && previous !== receiverEmail
          ? { previousRecipient: previous }
          : {}),
      };
    },
    async schedule(id, request) {
      const { letter } = await find(id);
      const share: ScheduledShare = {
        letterId: id,
        title: letter.title,
        mode: request.mode,
        visibility: request.visibility,
        ...(request.receiverEmail === undefined ? {} : { receiverEmail: request.receiverEmail }),
        sendAt: request.sendAt,
        timeZone: request.timeZone,
      };
      const scheduled = await store.scheduled();
      scheduled.splice(
        0,
        scheduled.length,
        ...scheduled.filter((item) => item.letterId !== id),
        share,
      );
      return share;
    },
    readPublic(id) {
      const letter = full.get(id);
      if (letter?.share.authorization !== "PUBLIC") {
        return Promise.reject(new ApiError(404, "NOT_FOUND", "Not found."));
      }
      return Promise.resolve({
        id,
        title: letter.title,
        authorName: "A WriteNow writer",
        content: letter.content,
        fontFamily: letter.fontFamily,
        ...(letter.stationeryKey === undefined ? {} : { stationeryKey: letter.stationeryKey }),
        imageUrls: imageUrls(),
      });
    },
    async remove(id) {
      await find(id);
      full.delete(id);
      const cards = await store.summaries();
      cards.splice(
        cards.findIndex((card) => card.id === id),
        1,
      );
    },
    /* The fake reads the same text from every photo, as the backend's fake OCR does. */
    async importPhoto(_uploadId, title) {
      const letter = await service.create({
        title,
        fontFamily: "La Belle Aurore",
        content: {
          version: 1,
          blocks: [
            { type: "paragraph", align: "LEFT", runs: [{ text: "Dear Ada," }] },
            {
              type: "paragraph",
              align: "LEFT",
              runs: [{ text: "Thank you for the letter.\nIt made my week." }],
            },
          ],
        },
      });
      return { letter, confidence: 91.3 };
    },
  };
  return service;
}

/** Uploads kept as object URLs on the instance. */
export function createMemoryUploads(): UploadService & { urls: () => Record<string, string> } {
  const urls: Record<string, string> = {};
  let next = 0;
  return {
    urls: () => ({ ...urls }),
    upload(file, onProgress) {
      const id = `memory-upload-${String((next += 1))}`;
      urls[id] = typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : "";
      onProgress(1);
      return Promise.resolve(id);
    },
  };
}

export function createMemoryDrafts(): DraftStore {
  const drafts = new Map<string, StoredDraft>();
  return {
    get: (letterId) => Promise.resolve(structuredClone(drafts.get(letterId))),
    put: (draft) => {
      drafts.set(draft.letterId, structuredClone(draft));
      return Promise.resolve();
    },
    remove: (letterId) => {
      drafts.delete(letterId);
      return Promise.resolve();
    },
  };
}
