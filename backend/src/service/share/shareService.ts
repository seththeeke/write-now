import { NO_STATS, type StatsRecorder } from "../stats/statsService";
import { randomUUID } from "node:crypto";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { Account } from "../../models/account";
import type { ShareLetterRequest } from "../../models/api/shareLetterRequest";
import type { ShareResult } from "../../models/api/shareResult";
import { NotFoundError } from "../../models/errors";
import type { LetterChanges, LetterItem } from "../../models/letter";
import type { BlobStore } from "../blobs/blobStore";
import { shareState } from "../letter/letterService";
import type { EventPublisher } from "../events/eventPublisher";
import { DAY, type RateLimiter } from "../rate/rateLimiter";
import { newLetterCode } from "./codes";

export const SHARES_PER_DAY = 50;

/** The share types each mode stores, the legacy values (section 2.5 rule 2). */
const SHARE_TYPES = { LINK: "URL", SECRET_CODE: "SECRET_KEY", QR_CODE: "QR_CODE" } as const;

/** Letter URLs keep the legacy paths: `/view/<id>` when public, `/letters/<id>` when private (rule 5). */
export const letterUrl = (siteUrl: string, id: string, visibility: "PUBLIC" | "PRIVATE"): string =>
  `${siteUrl}/${visibility === "PUBLIC" ? "view" : "letters"}/${encodeURIComponent(id)}`;

export interface ShareServiceDeps {
  letters: LetterDao;
  limiter: RateLimiter;
  blobs: BlobStore;
  /** The stage's site origin, such as `https://writenow.social`. */
  siteUrl: string;
  qr: (url: string) => Promise<Buffer>;
  events: EventPublisher;
  now: () => number;
  newId?: () => string;
  /** Counts shares (section 2.10 rule 4). */
  stats?: StatsRecorder;
  newCode?: () => string;
}

export interface ShareService {
  share(account: Account, id: string, request: ShareLetterRequest): Promise<ShareResult>;
}

/**
 * Sharing (docs/specs/03-backend.md section 2.5): one recipient per letter, set
 * with every share attribute in one conditional update. Publishing `LetterShared`
 * joins with the events capability in leg BE-7.
 */
export function createShareService(deps: ShareServiceDeps): ShareService {
  const newId = deps.newId ?? randomUUID;
  const newCode = deps.newCode ?? newLetterCode;
  return {
    async share(account, id, request) {
      const letter = await deps.letters.get(id);
      if (letter?.accountId !== account.id) throw new NotFoundError();
      await deps.limiter.take(
        "SHARE",
        account.id,
        SHARES_PER_DAY,
        DAY,
        "You have shared 50 letters today.",
      );
      const shareEventId = newId();
      const url = letterUrl(deps.siteUrl, id, request.visibility);
      const receiverEmail = request.receiverEmail?.trim().toLowerCase();
      const letterCode = request.mode === "SECRET_CODE" ? newCode() : undefined;
      let qrPath: string | undefined;
      if (request.mode === "QR_CODE") {
        const file = `${id}-${shareEventId}.png`;
        await deps.blobs.put(`public/qr/${file}`, await deps.qr(url), "image/png");
        qrPath = `/media/qr/${file}`;
      }
      const changes: LetterChanges = {
        receiverEmail,
        authorization: request.visibility,
        shareType: SHARE_TYPES[request.mode],
        sentTimestamp: deps.now(),
        shareEventId,
        notifyReceiver: request.notifyReceiver,
        letterCode,
        lockStatus: letterCode === undefined ? undefined : "LOCKED",
        qrPath,
      };
      if (
        !(await deps.letters.patch(id, changes, { attribute: "accountId", equals: account.id }))
      ) {
        throw new NotFoundError();
      }
      await (deps.stats ?? NO_STATS).record("lettersShared");
      await deps.events.publish({
        type: "LetterShared",
        eventId: shareEventId,
        occurredAt: deps.now(),
        letterId: id,
        authorAccountId: account.id,
        title: letter.title,
        url,
        mode: request.mode,
        visibility: request.visibility,
        notifyReceiver: request.notifyReceiver,
        ...(receiverEmail === undefined ? {} : { receiverEmail }),
        ...(letterCode === undefined ? {} : { letterCode }),
        ...(qrPath === undefined ? {} : { qrUrl: `${deps.siteUrl}${qrPath}` }),
      });
      const previous = letter.receiverEmail;
      return {
        url,
        eventId: shareEventId,
        /* The changes only set share attributes, so the letter stays complete. */
        share: shareState({ ...letter, ...changes } as LetterItem, true),
        ...(letterCode === undefined ? {} : { letterCode }),
        ...(qrPath === undefined ? {} : { qrUrl: `${deps.siteUrl}${qrPath}` }),
        ...(previous !== undefined && previous !== receiverEmail
          ? { previousRecipient: previous }
          : {}),
      };
    },
  };
}
