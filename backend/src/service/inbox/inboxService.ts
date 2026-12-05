import type { AccountDao } from "../../dao/account/accountDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { Account } from "../../models/account";
import type { InboxResponse } from "../../models/api/inbox";
import type { LetterResponse } from "../../models/api/letter";
import type { UnlockRequest } from "../../models/api/unlockRequest";
import type { Caller } from "../../models/caller";
import { NotFoundError } from "../../models/errors";
import { DEFAULT_FONT, type LetterService } from "../letter/letterService";
import { previewOf, stationeryKeyOf } from "../letter/legacyContent";
import { HOUR, type RateLimiter } from "../rate/rateLimiter";
import { codesMatch } from "../share/codes";
import { authorNames } from "./authors";

export const UNLOCKS_PER_HOUR = 10;

export interface InboxServiceDeps {
  letters: LetterDao;
  accounts: AccountDao;
  letterService: LetterService;
  limiter: RateLimiter;
}

export interface InboxService {
  list(caller: Caller, cursor?: string): Promise<InboxResponse>;
  unlock(account: Account, caller: Caller, request: UnlockRequest): Promise<LetterResponse>;
}

/**
 * The inbox and unlock (docs/specs/03-backend.md section 2.12). Blocked authors
 * and reported letters leave the inbox with the safety bundle (leg BE-9).
 */
export function createInboxService(deps: InboxServiceDeps): InboxService {
  return {
    async list(caller, cursor) {
      if (!caller.emailVerified || caller.email === undefined) return { letters: [] };
      const page = await deps.letters.listByReceiver(caller.email.toLowerCase(), {
        ...(cursor === undefined ? {} : { cursor }),
      });
      const shown = page.items.filter((letter) => letter.moderationStatus !== "REMOVED");
      const names = await authorNames(
        deps.accounts,
        shown.map((letter) => letter.accountId),
      );
      return {
        letters: shown.map((letter) => {
          const locked = letter.lockStatus === "LOCKED";
          const stationeryKey = stationeryKeyOf(letter);
          return {
            id: letter.id,
            title: letter.title,
            authorAccountId: letter.accountId,
            authorName: names(letter.accountId),
            ...(locked ? {} : { preview: previewOf(letter) }),
            fontFamily: letter.fontFamily ?? DEFAULT_FONT,
            ...(stationeryKey === undefined ? {} : { stationeryKey }),
            sentTimestamp: letter.sentTimestamp,
            locked,
          };
        }),
        ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
      };
    },

    async unlock(account, caller, request) {
      await deps.limiter.take(
        "UNLOCK",
        account.id,
        UNLOCKS_PER_HOUR,
        HOUR,
        "Too many tries. Wait an hour and try again.",
      );
      const letter = await deps.letters.get(request.letterId);
      const recipient =
        letter !== undefined &&
        caller.emailVerified &&
        caller.email?.toLowerCase() === letter.receiverEmail &&
        letter.sentTimestamp !== undefined &&
        letter.moderationStatus !== "REMOVED";
      if (!recipient || !codesMatch(letter.letterCode, request.code)) throw new NotFoundError();
      if (letter.lockStatus === "LOCKED") {
        await deps.letters.patch(
          letter.id,
          { lockStatus: "UNLOCKED" },
          { attribute: "lockStatus", equals: "LOCKED" },
        );
      }
      return deps.letterService.get(account, caller, letter.id);
    },
  };
}
