/**
 * The shape of one entry in a bundle's import-free route list. `cdk/` builds API
 * routes and their authorization from these lists (backend/README.md section 2).
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type Tier = "PUBLIC" | "USER" | "ADMIN";

export interface Route {
  readonly method: HttpMethod;
  readonly path: string;
  readonly minimumTier: Tier;
}

/** `GET /v1/health`, the form API Gateway uses for a route key. */
export function routeKey(route: Pick<Route, "method" | "path">): string {
  return `${route.method} ${route.path}`;
}
