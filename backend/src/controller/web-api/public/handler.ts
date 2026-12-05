import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { FontCatalogResponseSchema } from "../../../models/api/fontCatalog";
import { StationeryCatalogResponseSchema } from "../../../models/api/stationeryCatalog";
import { PublicLetterSchema } from "../../../models/api/publicLetter";
import { NotFoundError } from "../../../models/errors";
import { createS3BlobStore } from "../../../service/blobs/s3BlobStore";
import { NO_EVENTS } from "../../../service/events/eventPublisher";
import { NO_SCHEDULER } from "../../../service/scheduler/scheduler";
import { createCatalogService, type CatalogService } from "../../../service/catalog/catalogService";
import type { PublicLetterService } from "../../../service/letter/publicLetterService";
import { createLetterServices } from "../../../service/letterServices";
import { createDynamoStorage, requiredEnv, tableNamesFrom } from "../../../service/storage";
import { pathParameter } from "../shared/request";
import { json, type ApiResult } from "../shared/responses";
import { createRouter, type Router } from "../shared/router";
import { publicRoutes } from "./publicRoutes";

/** The catalogs change only with a deploy, so clients may keep them for an hour. */
const CATALOG_CACHE_SECONDS = 3600;

export interface PublicBundleDeps {
  catalog: CatalogService;
  /** Absent where the stage has no letter table yet (Prod before the cutover). */
  publicLetters: PublicLetterService | undefined;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createPublicRouter(deps: PublicBundleDeps): Router {
  const [getStationery, getFonts, getPublicLetter] = publicRoutes;
  return createRouter(
    [
      {
        route: getStationery,
        controller: () =>
          Promise.resolve(
            json(
              200,
              StationeryCatalogResponseSchema.parse(deps.catalog.stationery()),
              CATALOG_CACHE_SECONDS,
            ),
          ),
      },
      {
        route: getFonts,
        controller: () =>
          Promise.resolve(
            json(200, FontCatalogResponseSchema.parse(deps.catalog.fonts()), CATALOG_CACHE_SECONDS),
          ),
      },
      {
        route: getPublicLetter,
        controller: async (event) => {
          const id = pathParameter(event, "id");
          if (deps.publicLetters === undefined) throw new NotFoundError();
          return json(200, PublicLetterSchema.parse(await deps.publicLetters.get(id)));
        },
      },
    ],
    deps.log,
  );
}

let router: Router | undefined;

/** Public letters need the letter tables, which a stage has once its legacy tables exist. */
export function publicLettersFrom(env: NodeJS.ProcessEnv): PublicLetterService | undefined {
  if (env["LETTER_TABLE"] === undefined) return undefined;
  return createLetterServices({
    storage: createDynamoStorage(tableNamesFrom(env)),
    blobs: createS3BlobStore({ bucket: requiredEnv(env, "UPLOADS_BUCKET") }),
    catalog: createCatalogService(),
    siteUrl: requiredEnv(env, "SITE_URL"),
    events: NO_EVENTS,
    scheduler: NO_SCHEDULER,
    now: Date.now,
  }).publicLetters;
}

/** Deployed composition root: built on first use. */
export function deployedPublicRouter(env: NodeJS.ProcessEnv): Router {
  router ??= createPublicRouter({
    catalog: createCatalogService(),
    publicLetters: publicLettersFrom(env),
    log: logger.child({ bundle: "public" }),
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedPublicRouter(process.env)(event);
