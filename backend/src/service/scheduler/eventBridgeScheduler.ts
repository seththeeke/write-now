import {
  CreateScheduleCommand,
  DeleteScheduleCommand,
  SchedulerClient,
} from "@aws-sdk/client-scheduler";
import type { Scheduler } from "./scheduler";

export interface EventBridgeSchedulerOptions {
  /** The `scheduledShare` function each schedule invokes. */
  targetArn: string;
  /** The role EventBridge Scheduler assumes to invoke it. */
  roleArn: string;
  /** Where a share that keeps failing lands after its retries. */
  deadLetterArn: string;
  client?: SchedulerClient;
}

const isMissing = (error: unknown): boolean =>
  error instanceof Error && error.name === "ResourceNotFoundException";

/** The scheduler a deployed bundle reads from its environment. */
export const eventBridgeSchedulerFrom = (
  env: NodeJS.ProcessEnv,
  read: (env: NodeJS.ProcessEnv, name: string) => string,
): Scheduler =>
  createEventBridgeScheduler({
    targetArn: read(env, "SCHEDULE_TARGET_ARN"),
    roleArn: read(env, "SCHEDULER_ROLE_ARN"),
    deadLetterArn: read(env, "SCHEDULE_DLQ_ARN"),
  });

/** One-time EventBridge Scheduler schedules in the schedule's own time zone, deleted after they run (defect L-6). */
export function createEventBridgeScheduler(options: EventBridgeSchedulerOptions): Scheduler {
  const client = options.client ?? new SchedulerClient({});
  const cancel = async (name: string): Promise<void> => {
    try {
      await client.send(new DeleteScheduleCommand({ Name: name }));
    } catch (error: unknown) {
      if (!isMissing(error)) throw error;
    }
  };
  return {
    async schedule(schedule) {
      await cancel(schedule.name);
      await client.send(
        new CreateScheduleCommand({
          Name: schedule.name,
          ScheduleExpression: `at(${schedule.at}:00)`,
          ScheduleExpressionTimezone: schedule.timeZone,
          FlexibleTimeWindow: { Mode: "OFF" },
          ActionAfterCompletion: "DELETE",
          Target: {
            Arn: options.targetArn,
            RoleArn: options.roleArn,
            Input: JSON.stringify({ letterId: schedule.letterId }),
            RetryPolicy: { MaximumRetryAttempts: 3, MaximumEventAgeInSeconds: 3600 },
            DeadLetterConfig: { Arn: options.deadLetterArn },
          },
        }),
      );
    },
    cancel,
    status: () =>
      Promise.resolve({ available: true, detail: "EventBridge Scheduler one-time schedules." }),
  };
}
