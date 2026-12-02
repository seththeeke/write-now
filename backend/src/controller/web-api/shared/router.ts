import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { NotFoundError } from "../../../models/errors";
import type { Logger } from "../../../logger";
import { errorResponse, type ApiResult } from "./responses";
import { routeKey, type Route } from "./route";

export type Controller = (event: APIGatewayProxyEventV2) => Promise<ApiResult>;

export interface Binding {
  readonly route: Route;
  readonly controller: Controller;
}

export type Router = (event: APIGatewayProxyEventV2) => Promise<ApiResult>;

/**
 * Dispatches an HTTP API payload 2.0 event to the controller bound to its route
 * key, and turns every thrown error into the API error shape. Logs each request
 * and response (docs/standards/coding-conventions.md section 5).
 */
export function createRouter(bindings: readonly Binding[], log: Logger): Router {
  const table = new Map(bindings.map((binding) => [routeKey(binding.route), binding.controller]));
  return async (event) => {
    const key = event.routeKey;
    const requestLog = log.child({ routeKey: key, requestId: event.requestContext.requestId });
    requestLog.info("request");
    const controller = table.get(key);
    let result: ApiResult;
    try {
      if (controller === undefined) throw new NotFoundError(`No route for ${key}.`);
      result = await controller(event);
    } catch (error: unknown) {
      requestLog.error("request failed", { error });
      result = errorResponse(error);
    }
    requestLog.info("response", { statusCode: result.statusCode });
    return result;
  };
}
