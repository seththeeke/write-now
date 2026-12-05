import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { createAccountService, type AccountService } from "../../../service/account/accountService";
import { createSnsEventPublisher } from "../../../service/events/snsEventPublisher";
import { createSafetyService, type SafetyService } from "../../../service/safety/safetyService";
import { createDynamoStorage, requiredEnv, tableNamesFrom } from "../../../service/storage";
import type { ApiResult } from "../shared/responses";
import type { ResolveOptions } from "../shared/resolveCaller";
import { createRouter, type Router } from "../shared/router";
import { createSafetyControllers } from "./safetyControllers";
import { safetyRoutes } from "./safetyRoutes";

export interface SafetyBundleDeps {
  accounts: AccountService;
  safety: SafetyService;
  auth: ResolveOptions;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createSafetyRouter(deps: SafetyBundleDeps): Router {
  const [list, block, unblock, report] = safetyRoutes;
  const controllers = createSafetyControllers(deps);
  return createRouter(
    [
      { route: list, controller: controllers.list },
      { route: block, controller: controllers.block },
      { route: unblock, controller: controllers.unblock },
      { route: report, controller: controllers.report },
    ],
    deps.log,
  );
}

let router: Router | undefined;

/** Deployed composition root: built on first use from the Lambda environment. */
export function deployedSafetyRouter(env: NodeJS.ProcessEnv): Router {
  if (router !== undefined) return router;
  const log = logger.child({ bundle: "safety" });
  const storage = createDynamoStorage(tableNamesFrom(env));
  router = createSafetyRouter({
    accounts: createAccountService({
      accounts: storage.accounts,
      letters: storage.letters,
      now: Date.now,
      systemAccountId: env["WRITENOW_SYSTEM_ACCOUNT_ID"],
      log,
    }),
    safety: createSafetyService({
      safety: storage.safety,
      letters: storage.letters,
      accounts: storage.accounts,
      events: createSnsEventPublisher(requiredEnv(env, "EVENTS_TOPIC_ARN")),
      now: Date.now,
    }),
    auth: { allowDevHeader: false },
    log,
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedSafetyRouter(process.env)(event);
