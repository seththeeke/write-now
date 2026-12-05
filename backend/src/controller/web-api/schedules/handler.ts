import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { ScheduledShareSchema } from "../../../models/api/scheduledShare";
import { ScheduledShareListResponseSchema } from "../../../models/api/scheduledShareList";
import { ScheduleShareRequestSchema } from "../../../models/api/scheduleShareRequest";
import { createAccountService, type AccountService } from "../../../service/account/accountService";
import { createS3BlobStore } from "../../../service/blobs/s3BlobStore";
import { createCatalogService } from "../../../service/catalog/catalogService";
import { NO_EVENTS, type EventPublisher } from "../../../service/events/eventPublisher";
import { createLetterServices } from "../../../service/letterServices";
import {
  createScheduleService,
  type ScheduleService,
} from "../../../service/schedule/scheduleService";
import { eventBridgeSchedulerFrom } from "../../../service/scheduler/eventBridgeScheduler";
import type { Scheduler } from "../../../service/scheduler/scheduler";
import { createDynamoStorage, requiredEnv, tableNamesFrom } from "../../../service/storage";
import { parseBody, pathParameter } from "../shared/request";
import { json, noContent, type ApiResult } from "../shared/responses";
import { resolveCaller, type ResolveOptions } from "../shared/resolveCaller";
import { createRouter, type Router } from "../shared/router";
import { schedulesRoutes } from "./schedulesRoutes";

export interface SchedulesBundleDeps {
  accounts: AccountService;
  schedules: ScheduleService;
  auth: ResolveOptions;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server (docs/specs/03-backend.md section 2.10). */
export function createSchedulesRouter(deps: SchedulesBundleDeps): Router {
  const [schedule, list, cancel] = schedulesRoutes;
  const account = async (event: APIGatewayProxyEventV2) =>
    deps.accounts.resolve(resolveCaller(event, deps.auth));
  return createRouter(
    [
      {
        route: schedule,
        controller: async (event) => {
          const id = pathParameter(event, "id");
          const request = parseBody(event, ScheduleShareRequestSchema);
          return json(
            201,
            ScheduledShareSchema.parse(
              await deps.schedules.schedule(await account(event), id, request),
            ),
          );
        },
      },
      {
        route: list,
        controller: async (event) =>
          json(
            200,
            ScheduledShareListResponseSchema.parse({
              shares: await deps.schedules.list(await account(event)),
            }),
          ),
      },
      {
        route: cancel,
        controller: async (event) => {
          const letterId = pathParameter(event, "letterId");
          await deps.schedules.cancel(await account(event), letterId);
          return noContent();
        },
      },
    ],
    deps.log,
  );
}

/** The schedule service over a deployed stage, for this bundle and the `scheduledShare` controller. */
export function deployedScheduleService(
  env: NodeJS.ProcessEnv,
  scheduler: Scheduler,
  events: EventPublisher,
): {
  schedules: ScheduleService;
  accounts: AccountService;
} {
  const log = logger.child({ bundle: "schedules" });
  const storage = createDynamoStorage(tableNamesFrom(env));
  const services = createLetterServices({
    storage,
    blobs: createS3BlobStore({ bucket: requiredEnv(env, "UPLOADS_BUCKET") }),
    catalog: createCatalogService(),
    siteUrl: requiredEnv(env, "SITE_URL"),
    events,
    scheduler,
    now: Date.now,
  });
  return {
    schedules: createScheduleService({
      scheduled: storage.scheduled,
      letters: storage.letters,
      accounts: storage.accounts,
      shares: services.shares,
      scheduler,
      now: Date.now,
    }),
    accounts: createAccountService({
      accounts: storage.accounts,
      letters: storage.letters,
      now: Date.now,
      systemAccountId: env["WRITENOW_SYSTEM_ACCOUNT_ID"],
      log,
    }),
  };
}

let router: Router | undefined;

/** Deployed composition root: built on first use from the Lambda environment. */
export function deployedSchedulesRouter(env: NodeJS.ProcessEnv): Router {
  router ??= createSchedulesRouter({
    /* The bundle schedules and cancels; only the scheduledShare controller shares and publishes. */
    ...deployedScheduleService(env, eventBridgeSchedulerFrom(env, requiredEnv), NO_EVENTS),
    auth: { allowDevHeader: false },
    log: logger.child({ bundle: "schedules" }),
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedSchedulesRouter(process.env)(event);
