import type { APIGatewayProxyEventV2 } from "aws-lambda";
import type { Route } from "../controller/web-api/shared/route";
import { routeKey } from "../controller/web-api/shared/route";

/**
 * Turns a local HTTP request into the API Gateway HTTP API payload 2.0 event the
 * deployed handlers receive (docs/standards/local-development.md section 3).
 */

export interface LocalRequest {
  method: string;
  url: string;
  headers: Readonly<Record<string, string | string[] | undefined>>;
  body: string;
  sourceIp: string;
  requestId: string;
  now: Date;
}

export interface RouteMatch {
  route: Route;
  pathParameters: Record<string, string>;
}

/** Finds the route whose method matches and whose `{param}` template matches the path. */
export function matchRoute(
  routes: readonly Route[],
  method: string,
  path: string,
): RouteMatch | undefined {
  const segments = path.split("/");
  for (const route of routes) {
    if (route.method !== method) continue;
    const template = route.path.split("/");
    if (template.length !== segments.length) continue;
    const pathParameters: Record<string, string> = {};
    const matches = template.every((part, index) => {
      const segment = segments[index] ?? "";
      const param = /^\{(\w+)\}$/.exec(part);
      if (param?.[1] !== undefined) {
        pathParameters[param[1]] = decodeURIComponent(segment);
        return segment.length > 0;
      }
      return part === segment;
    });
    if (matches) return { route, pathParameters };
  }
  return undefined;
}

function headerMap(headers: LocalRequest["headers"]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined)
      result[name.toLowerCase()] = Array.isArray(value) ? value.join(",") : value;
  }
  return result;
}

export function toApiGatewayEvent(
  request: LocalRequest,
  match: RouteMatch,
): APIGatewayProxyEventV2 {
  const url = new URL(request.url, "http://localhost");
  const queryStringParameters = Object.fromEntries(url.searchParams.entries());
  const key = routeKey(match.route);
  const event: APIGatewayProxyEventV2 = {
    version: "2.0",
    routeKey: key,
    rawPath: url.pathname,
    rawQueryString: url.search.replace(/^\?/, ""),
    headers: headerMap(request.headers),
    isBase64Encoded: false,
    requestContext: {
      accountId: "local",
      apiId: "local",
      domainName: "localhost",
      domainPrefix: "localhost",
      http: {
        method: request.method,
        path: url.pathname,
        protocol: "HTTP/1.1",
        sourceIp: request.sourceIp,
        userAgent: headerMap(request.headers)["user-agent"] ?? "",
      },
      requestId: request.requestId,
      routeKey: key,
      stage: "$default",
      time: request.now.toUTCString(),
      timeEpoch: request.now.getTime(),
    },
  };
  if (Object.keys(queryStringParameters).length > 0)
    event.queryStringParameters = queryStringParameters;
  if (Object.keys(match.pathParameters).length > 0) event.pathParameters = match.pathParameters;
  if (request.body.length > 0) event.body = request.body;
  return event;
}
