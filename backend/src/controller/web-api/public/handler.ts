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
import {
  createDynamoStorage,
  createLibraryStorage,
  requiredEnv,
  tableNamesFrom,
} from "../../../service/storage";
import { parseBody, pathParameter } from "../shared/request";
import { ContactRequestSchema } from "../../../models/api/contactRequest";
import { PublicStatsResponseSchema } from "../../../models/api/publicStats";
import { createContactService, type ContactService } from "../../../service/contact/contactService";
import { createSesEmailSender } from "../../../service/email/sesEmailSender";
import { createRateLimiter } from "../../../service/rate/rateLimiter";
import { createStatsService, type StatsService } from "../../../service/stats/statsService";
import { json, noContent, type ApiResult } from "../shared/responses";
import { createRouter, type Router } from "../shared/router";
import { publicRoutes } from "./publicRoutes";

/** The catalogs change only with a deploy, so clients may keep them for an hour. */
const CATALOG_CACHE_SECONDS = 3600;

export interface PublicBundleDeps {
  catalog: CatalogService;
  /** Absent where the stage has no letter table yet (Prod before the cutover). */
  publicLetters: PublicLetterService | undefined;
  stats: StatsService;
  contact: ContactService;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createPublicRouter(deps: PublicBundleDeps): Router {
  const [getStationery, getFonts, getPublicLetter, getStats, postContact] = publicRoutes;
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
      {
        route: getStats,
        controller: async () =>
          json(
            200,
            PublicStatsResponseSchema.parse(await deps.stats.totals()),
            CATALOG_CACHE_SECONDS,
          ),
      },
      {
        route: postContact,
        controller: async (event) => {
          const request = parseBody(event, ContactRequestSchema);
          await deps.contact.send(request, event.requestContext.http.sourceIp);
          return noContent();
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
  router ??= publicRouterFrom(env);
  return router;
}

function publicRouterFrom(env: NodeJS.ProcessEnv): Router {
  const library = createLibraryStorage(requiredEnv(env, "LIBRARY_TABLE"));
  return createPublicRouter({
    catalog: createCatalogService(),
    publicLetters: publicLettersFrom(env),
    stats: createStatsService({
      stats: library.stats,
      now: Date.now,
      log: logger.child({ bundle: "public" }),
    }),
    contact: createContactService({
      email: createSesEmailSender(),
      limiter: createRateLimiter(library.rates, Date.now),
    }),
    log: logger.child({ bundle: "public" }),
  });
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedPublicRouter(process.env)(event);
