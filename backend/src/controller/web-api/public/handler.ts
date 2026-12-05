import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { FontCatalogResponseSchema } from "../../../models/api/fontCatalog";
import { StationeryCatalogResponseSchema } from "../../../models/api/stationeryCatalog";
import { createCatalogService, type CatalogService } from "../../../service/catalog/catalogService";
import { json, type ApiResult } from "../shared/responses";
import { createRouter, type Router } from "../shared/router";
import { publicRoutes } from "./publicRoutes";

/** The catalogs change only with a deploy, so clients may keep them for an hour. */
const CATALOG_CACHE_SECONDS = 3600;

export interface PublicBundleDeps {
  catalog: CatalogService;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createPublicRouter(deps: PublicBundleDeps): Router {
  const [getStationery, getFonts] = publicRoutes;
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
    ],
    deps.log,
  );
}

let router: Router | undefined;

/** Deployed composition root: built on first use. */
export function deployedPublicRouter(): Router {
  router ??= createPublicRouter({
    catalog: createCatalogService(),
    log: logger.child({ bundle: "public" }),
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedPublicRouter()(event);
