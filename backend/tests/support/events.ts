import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { createLogger, type Logger } from "../../src/logger";

/** A minimal HTTP API payload 2.0 event for unit tests. */
export function apiEvent(
  routeKey: string,
  overrides: Partial<APIGatewayProxyEventV2> = {},
): APIGatewayProxyEventV2 {
  const [method = "GET", path = "/"] = routeKey.split(" ");
  return {
    version: "2.0",
    routeKey,
    rawPath: path,
    rawQueryString: "",
    headers: {},
    isBase64Encoded: false,
    requestContext: {
      accountId: "test",
      apiId: "test",
      domainName: "test",
      domainPrefix: "test",
      http: { method, path, protocol: "HTTP/1.1", sourceIp: "127.0.0.1", userAgent: "vitest" },
      requestId: "request-1",
      routeKey,
      stage: "$default",
      time: "01/Dec/2026:12:00:00 +0000",
      timeEpoch: 1_796_126_400_000,
    },
    ...overrides,
  };
}

/** A logger that keeps entries in memory instead of writing them. */
export function memoryLogger(): { log: Logger; entries: () => Record<string, unknown>[] } {
  const lines: string[] = [];
  const log = createLogger({
    level: "DEBUG",
    write: (line) => lines.push(line),
    now: () => new Date(0),
  });
  return { log, entries: () => lines.map((line) => JSON.parse(line) as Record<string, unknown>) };
}
