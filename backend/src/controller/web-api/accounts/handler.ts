import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { createAccountService, type AccountService } from "../../../service/account/accountService";
import { createAccountDeletion } from "../../../service/account/accountDeletion";
import { createS3BlobStore } from "../../../service/blobs/s3BlobStore";
import { createCatalogService } from "../../../service/catalog/catalogService";
import { NO_EVENTS } from "../../../service/events/eventPublisher";
import { createCognitoIdentityProvider } from "../../../service/identity/cognitoIdentityProvider";
import { createLetterServices } from "../../../service/letterServices";
import { eventBridgeSchedulerFrom } from "../../../service/scheduler/eventBridgeScheduler";
import { createStatsService } from "../../../service/stats/statsService";
import {
  createDynamoStorage,
  requiredEnv,
  tableNamesFrom,
  type DynamoStorage,
} from "../../../service/storage";
import type { ApiResult } from "../shared/responses";
import type { ResolveOptions } from "../shared/resolveCaller";
import { createRouter, type Router } from "../shared/router";
import { accountsRoutes } from "./accountsRoutes";
import {
  createDeleteMeController,
  createGetMeController,
  createPatchMeController,
} from "./meControllers";
import type { AccountDeletion } from "../../../service/account/accountDeletion";

export interface AccountsBundleDeps {
  accounts: AccountService;
  deletion: AccountDeletion;
  auth: ResolveOptions;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createAccountsRouter(deps: AccountsBundleDeps): Router {
  const [getMe, patchMe, deleteMe] = accountsRoutes;
  return createRouter(
    [
      { route: getMe, controller: createGetMeController(deps) },
      { route: patchMe, controller: createPatchMeController(deps) },
      { route: deleteMe, controller: createDeleteMeController(deps) },
    ],
    deps.log,
  );
}

let router: Router | undefined;

/** The account deletion over a deployed stage: S3, EventBridge Scheduler and the stage's user pool. */
export function deployedAccountDeletion(
  env: NodeJS.ProcessEnv,
  storage: DynamoStorage,
  log: Logger,
): AccountDeletion {
  const blobs = createS3BlobStore({ bucket: requiredEnv(env, "UPLOADS_BUCKET") });
  const services = createLetterServices({
    storage,
    blobs,
    catalog: createCatalogService(),
    siteUrl: requiredEnv(env, "SITE_URL"),
    events: NO_EVENTS,
    scheduler: eventBridgeSchedulerFrom(env, requiredEnv),
    now: Date.now,
  });
  return createAccountDeletion({
    ...storage,
    letterService: services.letters,
    blobs,
    identity: createCognitoIdentityProvider({ userPoolId: requiredEnv(env, "USER_POOL_ID") }),
    log,
  });
}

/** Deployed composition root: built on first use from the Lambda environment. */
export function deployedAccountsRouter(env: NodeJS.ProcessEnv): Router {
  if (router !== undefined) return router;
  const log = logger.child({ bundle: "accounts" });
  const storage = createDynamoStorage(tableNamesFrom(env));
  const accounts = createAccountService({
    accounts: storage.accounts,
    letters: storage.letters,
    stats: createStatsService({ stats: storage.stats, now: Date.now, log }),
    now: Date.now,
    systemAccountId: env["WRITENOW_SYSTEM_ACCOUNT_ID"],
    log,
  });
  router = createAccountsRouter({
    accounts,
    deletion: deployedAccountDeletion(env, storage, log),
    auth: { allowDevHeader: false },
    log,
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedAccountsRouter(process.env)(event);
