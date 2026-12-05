import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { createAccountService, type AccountService } from "../../../service/account/accountService";
import { createCatalogService } from "../../../service/catalog/catalogService";
import { createS3BlobStore } from "../../../service/blobs/s3BlobStore";
import { createSnsEventPublisher } from "../../../service/events/snsEventPublisher";
import { eventBridgeSchedulerFrom } from "../../../service/scheduler/eventBridgeScheduler";
import { createDynamoStorage, requiredEnv, tableNamesFrom } from "../../../service/storage";
import { createLetterServices, type LetterServices } from "../../../service/letterServices";
import type { ApiResult } from "../shared/responses";
import type { ResolveOptions } from "../shared/resolveCaller";
import { createRouter, type Router } from "../shared/router";
import { createFolderControllers } from "./folderControllers";
import { createLetterControllers } from "./letterControllers";
import { lettersRoutes } from "./lettersRoutes";

export interface LettersBundleDeps extends Omit<LetterServices, "publicLetters"> {
  accounts: AccountService;
  auth: ResolveOptions;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createLettersRouter(deps: LettersBundleDeps): Router {
  const [list, create, get, update, remove, upload, share, inbox, unlock, ...folderRoutes] =
    lettersRoutes;
  const [listFolders, createFolder, renameFolder, deleteFolder] = folderRoutes;
  const controllers = createLetterControllers(deps);
  const folders = createFolderControllers(deps);
  return createRouter(
    [
      { route: list, controller: controllers.list },
      { route: create, controller: controllers.create },
      { route: get, controller: controllers.get },
      { route: update, controller: controllers.update },
      { route: remove, controller: controllers.remove },
      { route: upload, controller: controllers.upload },
      { route: share, controller: controllers.share },
      { route: inbox, controller: controllers.inbox },
      { route: unlock, controller: controllers.unlock },
      { route: listFolders, controller: folders.listFolders },
      { route: createFolder, controller: folders.createFolder },
      { route: renameFolder, controller: folders.renameFolder },
      { route: deleteFolder, controller: folders.deleteFolder },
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
  const services = createLetterServices({
    storage,
    blobs: createS3BlobStore({ bucket: requiredEnv(env, "UPLOADS_BUCKET") }),
    catalog: createCatalogService(),
    siteUrl: requiredEnv(env, "SITE_URL"),
    events: createSnsEventPublisher(requiredEnv(env, "EVENTS_TOPIC_ARN")),
    scheduler: eventBridgeSchedulerFrom(env, requiredEnv),
    now: Date.now,
  });
  router = createLettersRouter({
    ...services,
    accounts: createAccountService({
      accounts: storage.accounts,
      letters: storage.letters,
      now: Date.now,
      systemAccountId: env["WRITENOW_SYSTEM_ACCOUNT_ID"],
      log,
    }),
    auth: { allowDevHeader: false },
    log,
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedLettersRouter(process.env)(event);
