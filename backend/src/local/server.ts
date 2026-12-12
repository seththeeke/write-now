import { z } from "zod";
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Logger } from "../logger";
import { allRoutes } from "../controller/web-api/allRoutes";
import { matchRoute, toApiGatewayEvent } from "./eventAdapter";
import { parseMultipart } from "./multipart";
import type { Providers } from "./providers";
import { seed, SeedSetSchema } from "./seeds";

/** `POST /local/run/migrate-users`: the legacy pool's users the job reads. */
const MigrateUsersBodySchema = z.object({
  users: z.array(z.object({ email: z.email(), emailVerified: z.boolean() })),
  notify: z.boolean().default(false),
});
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

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

const BLOBS_PATH = "/local/blobs";

/** `POST /local/blobs`: a form upload with a grant, as S3 takes a presigned post. */
async function uploadBlob(
  deps: LocalServerDeps,
  headers: IncomingMessage["headers"],
  body: Buffer,
): Promise<Reply> {
  const form = parseMultipart(headers["content-type"] ?? "", body);
  const file = form?.files["file"];
  if (form === undefined || file === undefined) {
    return jsonReply(400, {
      error: { code: "VALIDATION_ERROR", message: "Send the file as form data.", details: {} },
    });
  }
  const { fields } = form;
  const outcome = await deps.providers.blobs.accept(
    fields,
    file.body,
    fields["Content-Type"] ?? "",
  );
  return outcome.ok
    ? { status: 204 }
    : jsonReply(outcome.status, {
        error: {
          code: outcome.status === 403 ? "FORBIDDEN" : "VALIDATION_ERROR",
          message: outcome.message,
          details: {},
        },
      });
}

/** `GET /local/blobs/<key>?expires=`: a read through a URL from `presignRead`. */
async function readBlob(deps: LocalServerDeps, url: URL): Promise<Reply> {
  const key = decodeURIComponent(url.pathname.slice(BLOBS_PATH.length + 1));
  const object = await deps.providers.blobs.read(key, Number(url.searchParams.get("expires")));
  return object === undefined
    ? jsonReply(404, { error: { code: "NOT_FOUND", message: "No such blob.", details: {} } })
    : { status: 200, headers: { "content-type": object.contentType }, body: object.body };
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
    rawBody?: Buffer;
    sourceIp: string;
  },
): Promise<Reply> {
  const url = new URL(request.url, "http://localhost");
  const path = url.pathname;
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
  if (request.method === "POST" && path === BLOBS_PATH) {
    return uploadBlob(deps, request.headers, request.rawBody ?? Buffer.from(request.body));
  }
  if (request.method === "GET" && path.startsWith(`${BLOBS_PATH}/`)) return readBlob(deps, url);
  if (request.method === "GET" && path.startsWith("/media/qr/")) {
    /* QR images, served under the path CloudFront serves them in the stages. */
    const object = await deps.providers.blobs.readPublic(
      `public/qr/${decodeURIComponent(path.slice(10))}`,
    );
    return object === undefined
      ? jsonReply(404, { error: { code: "NOT_FOUND", message: "No such image.", details: {} } })
      : { status: 200, headers: { "content-type": object.contentType }, body: object.body };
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
  if (request.method === "GET" && path === "/local/recorded/email") {
    /* Notifications run after the request that raised them, so wait for them first. */
    await deps.providers.eventsSettled();
    const to = url.searchParams.get("to")?.toLowerCase();
    const emails = deps.providers.recordedEmail
      .filter((email) => to === undefined || email.to === to)
      .map(({ attachments, ...email }) => ({
        ...email,
        /* Attachments are listed without their bytes, which JSON cannot carry. */
        ...(attachments === undefined
          ? {}
          : {
              attachments: attachments.map(({ content, ...file }) => ({
                ...file,
                size: content.length,
              })),
            }),
      }));
    return jsonReply(200, { emails });
  }
  const run = /^\/local\/run\/scheduled-share\/([^/]+)$/.exec(path);
  if (request.method === "POST" && run !== null) {
    await deps.providers.runScheduledShare(decodeURIComponent(run[1] ?? ""));
    await deps.providers.eventsSettled();
    return { status: 204 };
  }
  if (request.method === "POST" && path === "/local/run/migrate-users") {
    const parsed = MigrateUsersBodySchema.safeParse(JSON.parse(request.body || "{}"));
    if (!parsed.success) {
      return jsonReply(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "Send users: [{ email, emailVerified }].",
          details: {},
        },
      });
    }
    return jsonReply(
      200,
      await deps.providers.runMigrateUsers(parsed.data.users, parsed.data.notify),
    );
  }
  if (request.method === "POST" && path === "/local/support-mail") {
    const raw = request.rawBody ?? Buffer.from(request.body);
    if (raw.length === 0) {
      return jsonReply(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "Send a raw message as the body.",
          details: {},
        },
      });
    }
    return jsonReply(
      200,
      await deps.providers.receiveSupportMail(raw, url.searchParams.get("stored") === "true"),
    );
  }
  if (request.method === "POST" && path === "/local/run/weekly-stats") {
    await deps.providers.runWeeklyStats();
    return { status: 204 };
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
        const rawBody = await readBody(request);
        const reply = await handleRequest(deps, {
          method: request.method ?? "GET",
          url: request.url ?? "/",
          headers: request.headers,
          body: rawBody.toString("utf8"),
          rawBody,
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
