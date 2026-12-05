import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { createAccountService, type AccountService } from "../../../service/account/accountService";
import { createDynamoStorage, tableNamesFrom } from "../../../service/storage";
import type { ApiResult } from "../shared/responses";
import type { ResolveOptions } from "../shared/resolveCaller";
import { createRouter, type Router } from "../shared/router";
import { accountsRoutes } from "./accountsRoutes";
import { createGetMeController, createPatchMeController } from "./meControllers";

export interface AccountsBundleDeps {
  accounts: AccountService;
  auth: ResolveOptions;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createAccountsRouter(deps: AccountsBundleDeps): Router {
  const [getMe, patchMe] = accountsRoutes;
  return createRouter(
    [
      { route: getMe, controller: createGetMeController(deps) },
      { route: patchMe, controller: createPatchMeController(deps) },
    ],
    deps.log,
  );
}

let router: Router | undefined;

/** Deployed composition root: built on first use from the Lambda environment. */
export function deployedAccountsRouter(env: NodeJS.ProcessEnv): Router {
  if (router !== undefined) return router;
  const log = logger.child({ bundle: "accounts" });
  const storage = createDynamoStorage(tableNamesFrom(env));
  const accounts = createAccountService({
    accounts: storage.accounts,
    letters: storage.letters,
    now: Date.now,
    systemAccountId: env["WRITENOW_SYSTEM_ACCOUNT_ID"],
    log,
  });
  router = createAccountsRouter({ accounts, auth: { allowDevHeader: false }, log });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedAccountsRouter(process.env)(event);
