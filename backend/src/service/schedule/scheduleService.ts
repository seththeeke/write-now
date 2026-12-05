import type { AccountDao } from "../../dao/account/accountDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { ScheduledShareDao } from "../../dao/schedule/scheduledShareDao";
import type { Account } from "../../models/account";
import type { ScheduledShare } from "../../models/api/scheduledShare";
import type { ScheduleShareRequest } from "../../models/api/scheduleShareRequest";
import { NotFoundError, ValidationError } from "../../models/errors";
import type { ScheduledShareItem } from "../../models/scheduledShareItem";
import type { Scheduler } from "../scheduler/scheduler";
import type { ShareService } from "../share/shareService";
import { isTimeZone, zonedInstant } from "./zonedTime";

const MINUTE = 60_000;
const SHARE_TYPES = { LINK: "URL", SECRET_CODE: "SECRET_KEY", QR_CODE: "QR_CODE" } as const;

/** An item this service wrote, with everything a share needs; legacy items lack these. */
type CompleteItem = ScheduledShareItem & {
  [K in "mode" | "visibility" | "sendAt" | "timeZone"]-?: NonNullable<ScheduledShareItem[K]>;
};
const isComplete = (item: ScheduledShareItem): item is CompleteItem =>
  item.mode !== undefined &&
  item.visibility !== undefined &&
  item.sendAt !== undefined &&
  item.timeZone !== undefined;

/** Each letter's schedule, `WriteNow-Share-<letterId>` (docs/specs/03-backend.md section 2.10 rule 1). */
export const scheduleName = (letterId: string): string => `WriteNow-Share-${letterId}`;

export interface ScheduleServiceDeps {
  scheduled: ScheduledShareDao;
  letters: LetterDao;
  accounts: AccountDao;
  shares: ShareService;
  scheduler: Scheduler;
  now: () => number;
}

export interface ScheduleService {
  schedule(
    account: Account,
    letterId: string,
    request: ScheduleShareRequest,
  ): Promise<ScheduledShare>;
  list(account: Account): Promise<ScheduledShare[]>;
  cancel(account: Account, letterId: string): Promise<void>;
  /** Runs a letter's scheduled share, as its schedule does. */
  run(letterId: string): Promise<void>;
  /** Removes a letter's scheduled share and schedule, as deleting the letter does. */
  remove(letterId: string): Promise<void>;
}

/** Scheduled shares (docs/specs/03-backend.md section 2.10). */
export function createScheduleService(deps: ScheduleServiceDeps): ScheduleService {
  const view = (item: CompleteItem, title: string): ScheduledShare => ({
    letterId: item.id,
    title,
    mode: item.mode,
    visibility: item.visibility,
    ...(item.receiver === undefined ? {} : { receiverEmail: item.receiver }),
    sendAt: item.sendAt,
    timeZone: item.timeZone,
  });
  const remove = async (letterId: string): Promise<void> => {
    await deps.scheduled.delete(letterId);
    await deps.scheduler.cancel(scheduleName(letterId));
  };
  return {
    async schedule(account, letterId, request) {
      const letter = await deps.letters.get(letterId);
      if (letter?.accountId !== account.id) throw new NotFoundError();
      if (!isTimeZone(request.timeZone))
        throw new ValidationError("Choose a time zone.", { fields: ["timeZone"] });
      const at = zonedInstant(request.sendAt, request.timeZone);
      if (at < deps.now() + 15 * MINUTE || at > deps.now() + 365 * 24 * 60 * MINUTE) {
        throw new ValidationError("Choose a time 15 minutes to a year from now.", {
          fields: ["sendAt"],
        });
      }
      const receiver = request.receiverEmail?.trim().toLowerCase();
      const item: CompleteItem = {
        id: letterId,
        accountId: account.id,
        authorization: request.visibility,
        shareType: SHARE_TYPES[request.mode],
        ...(receiver === undefined ? {} : { receiver }),
        notifyReceiver: request.notifyReceiver,
        sendAt: request.sendAt,
        timeZone: request.timeZone,
        scheduleName: scheduleName(letterId),
        mode: request.mode,
        visibility: request.visibility,
      };
      await deps.scheduled.put(item);
      await deps.scheduler.schedule({
        name: scheduleName(letterId),
        at: request.sendAt,
        timeZone: request.timeZone,
        letterId,
      });
      return view(item, letter.title);
    },
    async list(account) {
      const items = (await deps.scheduled.listByAccount(account.id)).filter(isComplete);
      const shown = await Promise.all(
        items.map(async (item) => view(item, (await deps.letters.get(item.id))?.title ?? "")),
      );
      return shown.sort(
        (a, b) => zonedInstant(a.sendAt, a.timeZone) - zonedInstant(b.sendAt, b.timeZone),
      );
    },
    async cancel(account, letterId) {
      const item = await deps.scheduled.get(letterId);
      if (item?.accountId !== account.id) throw new NotFoundError();
      await remove(letterId);
    },
    async run(letterId) {
      const item = await deps.scheduled.get(letterId);
      /* A cancelled share has no item: nothing to do. */
      if (item === undefined) return;
      const [letter, author] = await Promise.all([
        deps.letters.get(letterId),
        deps.accounts.get(item.accountId),
      ]);
      /* A letter deleted meanwhile takes its share with it (defect L-5). */
      if (letter === undefined || author === undefined || !isComplete(item)) {
        await deps.scheduled.delete(letterId);
        return;
      }
      await deps.shares.share(author, letterId, {
        mode: item.mode,
        visibility: item.visibility,
        ...(item.receiver === undefined ? {} : { receiverEmail: item.receiver }),
        notifyReceiver: item.notifyReceiver === true,
      });
      await deps.scheduled.delete(letterId);
    },
    remove,
  };
}
