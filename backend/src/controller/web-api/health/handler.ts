import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { StageSchema } from "../../../models/api/health";
import { createHealthService, type HealthService } from "../../../service/health/healthService";
import type { ApiResult } from "../shared/responses";
import { createRouter, type Router } from "../shared/router";
import { createHealthController } from "./healthController";
import { healthRoutes } from "./healthRoutes";

export interface HealthBundleDeps {
  health: HealthService;
  log: Logger;
}

/** The bundle's router, used by the deployed handler and by the local server. */
export function createHealthRouter(deps: HealthBundleDeps): Router {
  const [getHealth] = healthRoutes;
  return createRouter(
    [{ route: getHealth, controller: createHealthController(deps.health) }],
    deps.log,
  );
}

let router: Router | undefined;

/** Deployed composition root: built on first use from the Lambda environment. */
function deployedRouter(env: NodeJS.ProcessEnv): Router {
  router ??= createHealthRouter({
    health: createHealthService({ stage: StageSchema.parse(env["STAGE"]) }),
    log: logger.child({ bundle: "health" }),
  });
  return router;
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<ApiResult> =>
  deployedRouter(process.env)(event);
