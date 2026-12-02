import { describe, expect, it } from "vitest";
import { matchRoute, toApiGatewayEvent } from "../../../src/local/eventAdapter";
import type { Route } from "../../../src/controller/web-api/shared/route";

const routes: Route[] = [
  { method: "GET", path: "/v1/letters", minimumTier: "USER" },
  { method: "GET", path: "/v1/letters/{id}", minimumTier: "USER" },
  { method: "PATCH", path: "/v1/letters/{id}", minimumTier: "USER" },
];

describe("matchRoute", () => {
  it("matches static and templated paths by method", () => {
    expect(matchRoute(routes, "GET", "/v1/letters")?.route.path).toBe("/v1/letters");
    expect(matchRoute(routes, "PATCH", "/v1/letters/abc%20d")).toEqual({
      route: routes[2],
      pathParameters: { id: "abc d" },
    });
  });

  it("returns undefined for an unknown method, path, length or empty parameter", () => {
    expect(matchRoute(routes, "DELETE", "/v1/letters/abc")).toBeUndefined();
    expect(matchRoute(routes, "GET", "/v1/folders")).toBeUndefined();
    expect(matchRoute(routes, "GET", "/v1/letters/abc/extra")).toBeUndefined();
    expect(matchRoute(routes, "GET", "/v1/letters/")).toBeUndefined();
  });
});

describe("toApiGatewayEvent", () => {
  const now = new Date("2026-12-01T12:00:00.000Z");

  it("builds a payload 2.0 event with query, path parameters, headers and body", () => {
    const match = matchRoute(routes, "PATCH", "/v1/letters/l1");
    if (match === undefined) throw new Error("no match");
    const event = toApiGatewayEvent(
      {
        method: "PATCH",
        url: "/v1/letters/l1?draft=true",
        headers: {
          "Content-Type": "application/json",
          "X-Multi": ["a", "b"],
          skipped: undefined,
          "user-agent": "curl",
        },
        body: '{"title":"Hi"}',
        sourceIp: "127.0.0.1",
        requestId: "req-9",
        now,
      },
      match,
    );
    expect(event.routeKey).toBe("PATCH /v1/letters/{id}");
    expect(event.rawPath).toBe("/v1/letters/l1");
    expect(event.rawQueryString).toBe("draft=true");
    expect(event.queryStringParameters).toEqual({ draft: "true" });
    expect(event.pathParameters).toEqual({ id: "l1" });
    expect(event.headers).toEqual({
      "content-type": "application/json",
      "x-multi": "a,b",
      "user-agent": "curl",
    });
    expect(event.body).toBe('{"title":"Hi"}');
    expect(event.requestContext.requestId).toBe("req-9");
    expect(event.requestContext.timeEpoch).toBe(now.getTime());
    expect(event.requestContext.http.userAgent).toBe("curl");
  });

  it("omits empty query, parameters and body", () => {
    const match = matchRoute(routes, "GET", "/v1/letters");
    if (match === undefined) throw new Error("no match");
    const event = toApiGatewayEvent(
      {
        method: "GET",
        url: "/v1/letters",
        headers: {},
        body: "",
        sourceIp: "::1",
        requestId: "r",
        now,
      },
      match,
    );
    expect(event.queryStringParameters).toBeUndefined();
    expect(event.pathParameters).toBeUndefined();
    expect(event.body).toBeUndefined();
    expect(event.requestContext.http.userAgent).toBe("");
  });
});
