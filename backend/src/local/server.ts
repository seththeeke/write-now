import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Logger } from "../logger";
import { allRoutes } from "../controller/web-api/allRoutes";
import { matchRoute, toApiGatewayEvent } from "./eventAdapter";
import type { Providers } from "./providers";
import { seed, SeedSetSchema } from "./seeds";
import { stationery } from "./staticFiles";

/**
 * The local server (docs/standards/local-development.md section 3): serves every
 * bundle route through the same routers the Lambdas use, plus the local-only
 * routes, with CORS for the local web origins.
 */

export const LOCAL_WEB_ORIGINS = ["http://localhost:5173", "http://localhost:4173"];

interface Reply {
  status: number;
  headers?: Record<string, string>;
  body?: string | Buffer;
}

function corsHeaders(origin: string | undefined): Record<string, string> {
  if (origin === undefined || !LOCAL_WEB_ORIGINS.includes(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "authorization,content-type,x-dev-caller",
    "access-control-max-age": "600",
    vary: "origin",
  };
}

const jsonReply = (status: number, body: unknown): Reply => ({
  status,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

export interface LocalServerDeps {
  providers: Providers;
  log: Logger;
  now: () => Date;
}

export async function handleRequest(
  deps: LocalServerDeps,
  request: {
    method: string;
    url: string;
    headers: IncomingMessage["headers"];
    body: string;
    sourceIp: string;
  },
): Promise<Reply> {
  const path = new URL(request.url, "http://localhost").pathname;
  if (request.method === "OPTIONS") return { status: 204 };
  if (request.method === "GET" && path === "/local/status") {
    return jsonReply(200, {
      preset: deps.providers.settings.preset,
      capabilities: deps.providers.status(),
    });
  }
  if (request.method === "GET" && path.startsWith("/stationery/")) {
    const file = await stationery(path);
    return file === undefined
      ? jsonReply(404, {
          error: { code: "NOT_FOUND", message: `No stationery at ${path}.`, details: {} },
        })
      : {
          status: 200,
          headers: { "content-type": file.contentType, "cache-control": "no-cache" },
          body: file.body,
        };
  }
  if (request.method === "POST" && path === "/local/seed") {
    const parsed = SeedSetSchema.safeParse(
      (JSON.parse(request.body || "{}") as { set?: unknown }).set,
    );
    if (!parsed.success) {
      return jsonReply(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "set must be empty, demo or legacy.",
          details: {},
        },
      });
    }
    if (!deps.providers.storage.inMemory) {
      return jsonReply(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "Seeds load into in-memory storage only.",
          details: {},
        },
      });
    }
    return jsonReply(200, {
      set: parsed.data,
      ...(await seed(deps.providers.storage, parsed.data)),
    });
  }
  if (request.method === "POST" && path === "/local/reset") {
    deps.providers.reset();
    return { status: 204 };
  }
  for (const [bundle, routes] of Object.entries(allRoutes)) {
    const match = matchRoute(routes, request.method, path);
    const router = deps.providers.routers[bundle];
    if (match === undefined || router === undefined) continue;
    const event = toApiGatewayEvent(
      { ...request, requestId: randomUUID(), now: deps.now() },
      match,
    );
    const result = await router(event);
    return {
      status: result.statusCode,
      headers: Object.fromEntries(
        Object.entries(result.headers ?? {}).map(([name, value]) => [name, String(value)]),
      ),
      ...(result.body === undefined ? {} : { body: result.body }),
    };
  }
  return jsonReply(404, {
    error: { code: "NOT_FOUND", message: `No route for ${request.method} ${path}.`, details: {} },
  });
}

export function createLocalServer(deps: LocalServerDeps): Server {
  return createServer((request: IncomingMessage, response: ServerResponse) => {
    void (async () => {
      const cors = corsHeaders(request.headers.origin);
      try {
        const reply = await handleRequest(deps, {
          method: request.method ?? "GET",
          url: request.url ?? "/",
          headers: request.headers,
          body: await readBody(request),
          sourceIp: request.socket.remoteAddress ?? "127.0.0.1",
        });
        response.writeHead(reply.status, { ...reply.headers, ...cors });
        response.end(reply.body);
      } catch (error: unknown) {
        deps.log.error("local server failure", { error });
        response.writeHead(500, { "content-type": "application/json", ...cors });
        response.end(
          JSON.stringify({
            error: { code: "INTERNAL", message: "Local server failure.", details: {} },
          }),
        );
      }
    })();
  });
}
