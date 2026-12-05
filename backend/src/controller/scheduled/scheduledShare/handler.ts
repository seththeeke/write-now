import { z } from "zod";
import { logger } from "../../../logger";
import type { ScheduleService } from "../../../service/schedule/scheduleService";
import { NO_SCHEDULER } from "../../../service/scheduler/scheduler";
import { createSnsEventPublisher } from "../../../service/events/snsEventPublisher";
import { requiredEnv } from "../../../service/storage";
import { deployedScheduleService } from "../../web-api/schedules/handler";

/** What each `WriteNow-Share-<letterId>` schedule sends (docs/specs/03-backend.md section 2.10 rule 2). */
export const ScheduledShareInputSchema = z.object({ letterId: z.string().min(1) });

/** The `scheduledShare` controller: shares the letter as its author, then forgets the schedule. */
export function createScheduledShareHandler(
  schedules: ScheduleService,
): (input: unknown) => Promise<void> {
  const log = logger.child({ controller: "scheduledShare" });
  return async (input) => {
    const { letterId } = ScheduledShareInputSchema.parse(input);
    log.info("running scheduled share", { letterId });
    await schedules.run(letterId);
  };
}

let run: ((input: unknown) => Promise<void>) | undefined;

export const handler = async (input: unknown): Promise<void> => {
  /* Running a share schedules nothing, so the controller needs no scheduler of its own. */
  run ??= createScheduledShareHandler(
    deployedScheduleService(
      process.env,
      NO_SCHEDULER,
      createSnsEventPublisher(requiredEnv(process.env, "EVENTS_TOPIC_ARN")),
    ).schedules,
  );
  await run(input);
};
