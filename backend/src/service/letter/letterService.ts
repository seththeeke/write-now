import { NO_STATS, type StatsRecorder } from "../stats/statsService";
import { randomUUID } from "node:crypto";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { Account } from "../../models/account";
import type { CreateLetterRequest } from "../../models/api/createLetterRequest";
import type { LetterResponse, ShareState } from "../../models/api/letter";
import type { LetterListResponse } from "../../models/api/letterList";
import type { LetterRevisionResponse } from "../../models/api/letterRevision";
import type { UpdateLetterRequest } from "../../models/api/updateLetterRequest";
import type { Caller } from "../../models/caller";
import { NotFoundError, ValidationError } from "../../models/errors";
import type { LetterChanges, LetterItem } from "../../models/letter";
import type { LetterContent } from "../../models/api/letterContent";
import type { CatalogService } from "../catalog/catalogService";
import type { UploadService } from "../upload/uploadService";
import type { ReceiptDao } from "../../dao/receipt/receiptDao";
import type { EventPublisher } from "../events/eventPublisher";
import type { FolderService } from "../folder/folderService";
import { authorNameOf } from "../inbox/authors";
import { contentOf, plainText, PREVIEW_LENGTH, previewOf, stationeryKeyOf } from "./legacyContent";

/** What a recipient receives in place of a sealed letter's content. */
const SEALED_CONTENT: LetterContent = {
  version: 1,
  blocks: [{ type: "paragraph", align: "LEFT", runs: [] }],
};

/** The font a letter uses when it names none, as the legacy app did. */
export const DEFAULT_FONT = "La Belle Aurore";

/**
 * Spends one of a Free account's monthly letters (docs/specs/05-premium-experience-with-transaction.md
 * section 2.3); leg PRM-1 supplies the entitlement-backed implementation.
 */
export interface LetterCredits {
  consume(account: Account): Promise<void>;
}

export const UNLIMITED_CREDITS: LetterCredits = { consume: () => Promise.resolve() };

export interface LetterServiceDeps {
  letters: LetterDao;
  catalog: CatalogService;
  credits: LetterCredits;
  uploads: UploadService;
  receipts: ReceiptDao;
  events: EventPublisher;
  folders: Pick<FolderService, "check">;
  /** Removes a deleted letter's scheduled share and its schedule. */
  schedules: { remove(letterId: string): Promise<void> };
  now: () => number;
  newId?: () => string;
  /** Counts letters created and first opened (section 2.10 rule 4). */
  stats?: StatsRecorder;
}

export interface LetterService {
  list(
    account: Account,
    options: { cursor?: string; folderId?: string },
  ): Promise<LetterListResponse>;
  /** Creates a draft; an imported letter names the photo it came from, which it then owns. */
  create(
    account: Account,
    caller: Caller,
    request: CreateLetterRequest,
    origin?: { importUploadId: string },
  ): Promise<LetterResponse>;
  get(account: Account, caller: Caller, id: string): Promise<LetterResponse>;
  update(
    account: Account,
    id: string,
    request: UpdateLetterRequest,
  ): Promise<LetterRevisionResponse>;
  delete(account: Account, id: string): Promise<void>;
}

export function shareState(letter: LetterItem, isAuthor: boolean): ShareState {
  return {
    shareType: letter.shareType ?? (letter.sentTimestamp === undefined ? "DRAFT" : "URL"),
    authorization: letter.authorization,
    ...(letter.receiverEmail === undefined ? {} : { receiverEmail: letter.receiverEmail }),
    ...(letter.sentTimestamp === undefined ? {} : { sentTimestamp: letter.sentTimestamp }),
    locked: letter.lockStatus === "LOCKED",
    ...(isAuthor && letter.letterCode !== undefined ? { letterCode: letter.letterCode } : {}),
  };
}

/** Whether the caller may read a letter they did not write: its verified recipient, once sent (section 2.2 rule 1). */
const isRecipient = (letter: LetterItem, caller: Caller): boolean =>
  caller.emailVerified &&
  caller.email !== undefined &&
  letter.receiverEmail === caller.email &&
  letter.sentTimestamp !== undefined &&
  letter.moderationStatus !== "REMOVED";

/** The uploads a letter's image blocks reference. */
export const imageIdsOf = (content: LetterContent | undefined): string[] =>
  (content?.blocks ?? []).flatMap((block) => (block.type === "image" ? [block.attachmentId] : []));

/** Letters (docs/specs/03-backend.md section 2.2). Every other caller gets 404, never 403 (defect L-1). */
export function createLetterService(deps: LetterServiceDeps): LetterService {
  const newId = deps.newId ?? randomUUID;

  const checkStationery = (key: string | undefined): void => {
    if (key !== undefined && deps.catalog.byKey(key) === undefined) {
      throw new ValidationError("Choose stationery from the catalog.", {
        fields: ["stationeryKey"],
      });
    }
  };
  const checkFont = (family: string | undefined): void => {
    if (
      family !== undefined &&
      !deps.catalog.fonts().fonts.some((font) => font.family === family)
    ) {
      throw new ValidationError("Choose a font from the catalog.", { fields: ["fontFamily"] });
    }
  };
  const owned = async (account: Account, id: string): Promise<LetterItem> => {
    const letter = await deps.letters.get(id);
    if (letter?.accountId !== account.id) throw new NotFoundError();
    return letter;
  };
  /* The recipient's first read of the body writes a receipt and tells the author once (section 2.7). */
  const recordRead = async (reader: Account, letter: LetterItem): Promise<number> => {
    const now = deps.now();
    if (!(await deps.receipts.record(letter.id, reader.id, now))) {
      return (await deps.receipts.firstRead(letter.id)) ?? now;
    }
    await (deps.stats ?? NO_STATS).record("lettersOpened");
    await deps.events.publish({
      type: "LetterOpened",
      eventId: newId(),
      occurredAt: now,
      letterId: letter.id,
      authorAccountId: letter.accountId,
      title: letter.title,
      readerName: authorNameOf(reader),
    });
    return now;
  };
  const respond = async (letter: LetterItem, isAuthor: boolean): Promise<LetterResponse> => {
    const stationeryKey = stationeryKeyOf(letter);
    const content = contentOf(letter);
    return {
      id: letter.id,
      accountId: letter.accountId,
      isAuthor,
      title: letter.title,
      content,
      fontFamily: letter.fontFamily ?? DEFAULT_FONT,
      ...(stationeryKey === undefined ? {} : { stationeryKey }),
      ...(letter.folderId === undefined ? {} : { folderId: letter.folderId }),
      revision: letter.revision,
      createdTimestamp: letter.createdTimestamp,
      lastModifiedTimestamp: letter.lastModifiedTimestamp,
      share: shareState(letter, isAuthor),
      imageUrls: await deps.uploads.readUrls(letter.accountId, imageIdsOf(content)),
    };
  };

  return {
    async list(account, { cursor, folderId }) {
      const page = await deps.letters.listByAccount(account.id, {
        ...(cursor === undefined ? {} : { cursor }),
      });
      const items = page.items.filter((letter) =>
        folderId === undefined
          ? true
          : folderId === "none"
            ? letter.folderId === undefined
            : letter.folderId === folderId,
      );
      return {
        letters: items.map((letter) => {
          const stationeryKey = stationeryKeyOf(letter);
          return {
            id: letter.id,
            title: letter.title,
            preview: previewOf(letter),
            fontFamily: letter.fontFamily ?? DEFAULT_FONT,
            ...(stationeryKey === undefined ? {} : { stationeryKey }),
            ...(letter.folderId === undefined ? {} : { folderId: letter.folderId }),
            createdTimestamp: letter.createdTimestamp,
            lastModifiedTimestamp: letter.lastModifiedTimestamp,
            share: shareState(letter, true),
          };
        }),
        ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
      };
    },

    async create(account, caller, request, origin) {
      checkStationery(request.stationeryKey);
      checkFont(request.fontFamily);
      if (request.folderId !== undefined) await deps.folders.check(account, request.folderId);
      const id = newId();
      const imported = origin === undefined ? [] : [origin.importUploadId];
      await deps.uploads.attach(account.id, [...imageIdsOf(request.content), ...imported], id);
      await deps.credits.consume(account);
      const now = deps.now();
      const letter: LetterItem = {
        id,
        accountId: account.id,
        authorizationReferenceId: caller.sub,
        title: request.title,
        type: "DOCUMENT",
        authorization: "PRIVATE",
        fontFamily: request.fontFamily,
        ...(request.stationeryKey === undefined ? {} : { stationeryKey: request.stationeryKey }),
        ...(request.folderId === undefined ? {} : { folderId: request.folderId }),
        ...(origin === undefined ? {} : { importUploadId: origin.importUploadId }),
        content: request.content,
        contentVersion: request.content.version,
        preview: plainText(request.content).slice(0, PREVIEW_LENGTH),
        revision: 0,
        createdTimestamp: now,
        lastModifiedTimestamp: now,
      };
      await deps.letters.create(letter);
      await (deps.stats ?? NO_STATS).record("lettersCreated");
      return respond(letter, true);
    },

    async get(account, caller, id) {
      const letter = await deps.letters.get(id);
      if (letter === undefined) throw new NotFoundError();
      if (letter.accountId === account.id) {
        const readAt =
          letter.sentTimestamp === undefined ? undefined : await deps.receipts.firstRead(id);
        return {
          ...(await respond(letter, true)),
          ...(readAt === undefined ? {} : { readAt }),
          ...(letter.openCount === undefined ? {} : { openCount: letter.openCount }),
        };
      }
      if (!isRecipient(letter, caller)) throw new NotFoundError();
      /* A sealed letter shows its recipient only its title until the code opens it. */
      if (letter.lockStatus === "LOCKED") {
        return respond(
          { ...letter, letterCode: undefined, content: SEALED_CONTENT, body: undefined },
          false,
        );
      }
      const readAt = await recordRead(account, letter);
      return { ...(await respond({ ...letter, letterCode: undefined }, false)), readAt };
    },

    async update(account, id, request) {
      const current = await owned(account, id);
      checkStationery(request.stationeryKey);
      checkFont(request.fontFamily);
      const { expectedRevision, folderId, ...fields } = request;
      if (typeof folderId === "string") await deps.folders.check(account, folderId);
      const changes: LetterChanges = { ...fields };
      if (folderId !== undefined) changes.folderId = folderId ?? undefined;
      if (request.content !== undefined) {
        await deps.uploads.attach(account.id, imageIdsOf(request.content), id);
        changes.contentVersion = request.content.version;
        changes.preview = plainText(request.content).slice(0, PREVIEW_LENGTH);
        if (current.body !== undefined) changes.body = undefined;
      }
      return deps.letters.update(id, changes, expectedRevision, deps.now());
    },

    async delete(account, id) {
      const letter = await owned(account, id);
      await deps.letters.delete(id);
      const photo = letter.importUploadId === undefined ? [] : [letter.importUploadId];
      await deps.uploads.release(account.id, [...imageIdsOf(contentOf(letter)), ...photo], id);
      await deps.receipts.deleteAll(id);
      await deps.schedules.remove(id);
    },
  };
}
