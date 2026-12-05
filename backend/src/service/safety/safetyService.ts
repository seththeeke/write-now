import { randomUUID } from "node:crypto";
import type { AccountDao } from "../../dao/account/accountDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { SafetyDao } from "../../dao/safety/safetyDao";
import type { Account } from "../../models/account";
import type { BlockListResponse } from "../../models/api/blockList";
import type { BlockRequest } from "../../models/api/blockRequest";
import type { ReportRequest } from "../../models/api/reportRequest";
import type { Caller } from "../../models/caller";
import { NotFoundError, ValidationError } from "../../models/errors";
import type { LetterItem } from "../../models/letter";
import type { EventPublisher } from "../events/eventPublisher";
import { authorNames } from "../inbox/authors";

export interface SafetyServiceDeps {
  safety: SafetyDao;
  letters: LetterDao;
  accounts: AccountDao;
  events: EventPublisher;
  now: () => number;
  newId?: () => string;
}

export interface SafetyService {
  block(account: Account, caller: Caller, request: BlockRequest): Promise<void>;
  unblock(account: Account, accountId: string): Promise<void>;
  list(account: Account): Promise<BlockListResponse>;
  report(account: Account, caller: Caller, request: ReportRequest): Promise<void>;
}

/** A letter the caller received, or a public one: the letters a reader may block or report from. */
const readable = (letter: LetterItem | undefined, caller: Caller): letter is LetterItem =>
  letter !== undefined &&
  (letter.authorization === "PUBLIC" ||
    (caller.emailVerified &&
      caller.email?.toLowerCase() === letter.receiverEmail &&
      letter.sentTimestamp !== undefined));

/**
 * Blocks and reports (docs/specs/03-backend.md section 2.8). A blocked author
 * sees no difference; the inbox and notifications leave their letters out.
 */
export function createSafetyService(deps: SafetyServiceDeps): SafetyService {
  const newId = deps.newId ?? randomUUID;
  const letterFor = async (caller: Caller, letterId: string): Promise<LetterItem> => {
    const letter = await deps.letters.get(letterId);
    if (!readable(letter, caller)) throw new NotFoundError();
    return letter;
  };
  return {
    async block(account, caller, request) {
      const authorId =
        "accountId" in request
          ? request.accountId
          : (await letterFor(caller, request.letterId)).accountId;
      if (authorId === account.id)
        throw new ValidationError("You cannot block yourself.", { fields: ["accountId"] });
      if ("accountId" in request && (await deps.accounts.get(authorId)) === undefined)
        throw new NotFoundError();
      await deps.safety.block(account.id, authorId, deps.now());
    },
    unblock: (account, accountId) => deps.safety.unblock(account.id, accountId),
    async list(account) {
      const blocks = await deps.safety.blocks(account.id);
      const names = await authorNames(
        deps.accounts,
        blocks.map((block) => block.accountId),
      );
      return {
        blocks: blocks
          .map((block) => ({ ...block, name: names(block.accountId) }))
          .sort((a, b) => b.createdAt - a.createdAt),
      };
    },
    async report(account, caller, request) {
      const letter = await letterFor(caller, request.letterId);
      const reportId = newId();
      const now = deps.now();
      await deps.safety.fileReport({
        reportId,
        letterId: letter.id,
        reporterAccountId: account.id,
        authorAccountId: letter.accountId,
        reason: request.reason,
        details: request.details,
        status: "OPEN",
        createdAt: now,
      });
      await deps.events.publish({
        type: "ReportFiled",
        eventId: newId(),
        occurredAt: now,
        reportId,
        letterId: letter.id,
        reason: request.reason,
        details: request.details,
      });
    },
  };
}
