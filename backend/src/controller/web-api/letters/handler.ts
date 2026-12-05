import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { createAccountService, type AccountService } from "../../../service/account/accountService";
import { createCatalogService } from "../../../service/catalog/catalogService";
import {
  createLetterService,
  UNLIMITED_CREDITS,
  type LetterService,
} from "../../../service/letter/letterService";
import { createDynamoStorage, tableNamesFrom } from "../../../service/storage";
import type { ApiResult } from "../shared/responses";
import type { ResolveOptions } from "../shared/resolveCaller";
import { createRouter, type Router } from "../shared/router";
import { createLetterControllers } from "./letterControllers";
import { lettersRoutes } from "./lettersRoutes";

export interface LettersBundleDeps {
  accounts: AccountService;
  letters: LetterService;
  auth: ResolveOptions;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createLettersRouter(deps: LettersBundleDeps): Router {
  const [list, create, get, update, remove] = lettersRoutes;
  const controllers = createLetterControllers(deps);
  return createRouter(
    [
      { route: list, controller: controllers.list },
      { route: create, controller: controllers.create },
      { route: get, controller: controllers.get },
      { route: update, controller: controllers.update },
      { route: remove, controller: controllers.remove },
    ],
    deps.log,
  );
}

let router: Router | undefined;

/** Deployed composition root: built on first use from the Lambda environment. */
export function deployedLettersRouter(env: NodeJS.ProcessEnv): Router {
  if (router !== undefined) return router;
  const log = logger.child({ bundle: "letters" });
  const storage = createDynamoStorage(tableNamesFrom(env));
  router = createLettersRouter({
    accounts: createAccountService({
      accounts: storage.accounts,
      letters: storage.letters,
      now: Date.now,
      systemAccountId: env["WRITENOW_SYSTEM_ACCOUNT_ID"],
      log,
    }),
    letters: createLetterService({
      letters: storage.letters,
      catalog: createCatalogService(),
      credits: UNLIMITED_CREDITS,
      now: Date.now,
    }),
    auth: { allowDevHeader: false },
    log,
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedLettersRouter(process.env)(event);
