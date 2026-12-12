import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProviders, type Providers } from "../../../src/local/providers";
import { createLocalServer, handleRequest, LOCAL_WEB_ORIGINS } from "../../../src/local/server";
import { loadSettings } from "../../../src/local/settings";
import { stationery } from "../../../src/local/staticFiles";
import { memoryLogger } from "../../support/events";

vi.mock("../../../src/local/staticFiles", () => ({ stationery: vi.fn() }));

function deps(overrides: Partial<Providers> = {}) {
  const { log, entries } = memoryLogger();
  const providers = { ...createProviders(loadSettings({ APP_PRESET: "ci" }), log), ...overrides };
  return { deps: { providers, log, now: () => new Date("2026-12-01T00:00:00Z") }, entries };
}

const request = (method: string, url: string, body = "") => ({
  method,
  url,
  headers: {},
  body,
  sourceIp: "127.0.0.1",
});

describe("handleRequest", () => {
  it("serves bundle routes through their router", async () => {
    const reply = await handleRequest(deps().deps, request("GET", "/v1/health"));
    expect(reply.status).toBe(200);
    expect(reply.headers).toMatchObject({ "content-type": "application/json" });
    expect(JSON.parse(String(reply.body))).toEqual({ status: "OK", stage: "LOCAL" });
  });

  it("answers preflight, status and reset", async () => {
    const reset = vi.fn();
    const { deps: d } = deps({ reset });
    expect((await handleRequest(d, request("OPTIONS", "/v1/health"))).status).toBe(204);
    const status = await handleRequest(d, request("GET", "/local/status"));
    expect(JSON.parse(String(status.body))).toMatchObject({ preset: "ci" });
    expect((await handleRequest(d, request("POST", "/local/reset"))).status).toBe(204);
    expect(reset).toHaveBeenCalledOnce();
  });

  it("returns 404 for unknown paths and bundles without a router", async () => {
    expect((await handleRequest(deps().deps, request("GET", "/nope"))).status).toBe(404);
    const { deps: d } = deps({ routers: {} });
    expect((await handleRequest(d, request("GET", "/v1/health"))).status).toBe(404);
  });

  it("serves stationery images, and 404 for a missing one", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    vi.mocked(stationery).mockResolvedValueOnce({ contentType: "image/png", body: png });
    const reply = await handleRequest(deps().deps, request("GET", "/stationery/alphabet/A.png"));
    expect(stationery).toHaveBeenCalledWith("/stationery/alphabet/A.png");
    expect(reply).toEqual({
      status: 200,
      headers: { "content-type": "image/png", "cache-control": "no-cache" },
      body: png,
    });
    vi.mocked(stationery).mockResolvedValueOnce(undefined);
    const missing = await handleRequest(deps().deps, request("GET", "/stationery/none.png"));
    expect(missing.status).toBe(404);
  });

  it("loads a seed set into memory storage and refuses others", async () => {
    const { deps: d } = deps();
    const reply = await handleRequest(
      d,
      request("POST", "/local/seed", JSON.stringify({ set: "demo" })),
    );
    expect(reply.status).toBe(200);
    expect(JSON.parse(String(reply.body))).toEqual({ set: "demo", accounts: 5, letters: 6 });
    expect(
      (await handleRequest(d, request("POST", "/local/seed", JSON.stringify({ set: "prod" }))))
        .status,
    ).toBe(400);
    expect((await handleRequest(d, request("POST", "/local/seed"))).status).toBe(400);
    const { deps: aws } = deps({ storage: { ...d.providers.storage, inMemory: false } });
    const refused = await handleRequest(
      aws,
      request("POST", "/local/seed", JSON.stringify({ set: "demo" })),
    );
    expect(JSON.parse(String(refused.body))).toMatchObject({
      error: { message: "Seeds load into in-memory storage only." },
    });
  });

  it("accepts blob uploads with a grant and serves them back", async () => {
    const { deps: d } = deps();
    const grant = await d.providers.blobs.presignUpload({
      key: "uploads/a/LETTER_IMAGE/u1",
      contentType: "image/png",
      maxBytes: 10,
      expiresSeconds: 60,
    });
    const form = new FormData();
    for (const [name, value] of Object.entries(grant.fields)) form.append(name, value);
    form.append("file", new Blob([Buffer.from("png")], { type: "image/png" }), "a.png");
    const encoded = new Request("http://x/", { method: "POST", body: form });
    const upload = (body: Buffer, type = encoded.headers.get("content-type") ?? "") =>
      handleRequest(d, {
        ...request("POST", "/local/blobs"),
        headers: { "content-type": type },
        rawBody: body,
      });
    const bytes = Buffer.from(await encoded.arrayBuffer());
    expect((await upload(bytes)).status).toBe(204);
    expect((await upload(bytes)).status).toBe(403);
    expect((await upload(Buffer.from("{}"), "application/json")).status).toBe(400);
    const read = new URL(await d.providers.blobs.presignRead("uploads/a/LETTER_IMAGE/u1", 60));
    const served = await handleRequest(d, request("GET", `${read.pathname}${read.search}`));
    expect(served).toMatchObject({ status: 200, headers: { "content-type": "image/png" } });
    expect(String(served.body)).toBe("png");
    expect((await handleRequest(d, request("GET", "/local/blobs/missing?expires=1"))).status).toBe(
      404,
    );
  });

  it("checks the grant's type on a blob upload sent without a raw body", async () => {
    const { deps: d } = deps();
    const grant = await d.providers.blobs.presignUpload({
      key: "k",
      contentType: "image/png",
      maxBytes: 10,
      expiresSeconds: 60,
    });
    const body = [
      "--b",
      'Content-Disposition: form-data; name="key"',
      "",
      "k",
      "--b",
      'Content-Disposition: form-data; name="token"',
      "",
      grant.fields["token"] ?? "",
      "--b",
      'Content-Disposition: form-data; name="file"; filename="a"',
      "",
      "x",
      "--b--",
    ].join("\r\n");
    const reply = await handleRequest(d, {
      ...request("POST", "/local/blobs", body),
      headers: { "content-type": "multipart/form-data; boundary=b" },
    });
    expect(reply.status).toBe(400);
  });

  it("lists recorded emails after in-process notifications settle, by recipient", async () => {
    const { deps: d } = deps();
    d.providers.recordedEmail.push(
      { to: "a@x.co", subject: "A", html: "", text: "" },
      { to: "b@x.co", subject: "B", html: "", text: "" },
    );
    const all = await handleRequest(d, request("GET", "/local/recorded/email"));
    expect(JSON.parse(String(all.body))).toMatchObject({
      emails: [{ to: "a@x.co" }, { to: "b@x.co" }],
    });
    const one = await handleRequest(d, request("GET", "/local/recorded/email?to=B@X.co"));
    expect(JSON.parse(String(one.body))).toEqual({
      emails: [{ to: "b@x.co", subject: "B", html: "", text: "" }],
    });
  });

  it("runs the migration job and the weekly email, and resets the user directory", async () => {
    const { deps: d } = deps();
    const bad = await handleRequest(d, request("POST", "/local/run/migrate-users"));
    expect(bad.status).toBe(400);
    const run = await handleRequest(
      d,
      request(
        "POST",
        "/local/run/migrate-users",
        JSON.stringify({ users: [{ email: "a@x.co", emailVerified: true }] }),
      ),
    );
    expect(JSON.parse(String(run.body))).toEqual({ linked: [], notified: [], skipped: 1 });
    expect((await handleRequest(d, request("POST", "/local/run/weekly-stats"))).status).toBe(204);
    expect((await handleRequest(d, request("POST", "/local/reset"))).status).toBeLessThan(300);
  });

  it("delivers support mail inline or stored, and lists attachments without bytes", async () => {
    const { deps: d } = deps();
    const raw = [
      "From: Jane <jane@example.com>",
      "Subject: Help",
      'Content-Type: multipart/mixed; boundary="b"',
      "",
      "--b",
      "Content-Type: text/plain",
      "",
      "Hi",
      "--b",
      "Content-Type: text/plain",
      'Content-Disposition: attachment; filename="note.txt"',
      "",
      "note",
      "--b--",
    ].join("\r\n");
    const empty = await handleRequest(d, request("POST", "/local/support-mail"));
    expect(empty.status).toBe(400);
    const inline = await handleRequest(d, request("POST", "/local/support-mail", raw));
    expect(JSON.parse(String(inline.body))).toHaveProperty("messageId");
    const stored = await handleRequest(d, {
      ...request("POST", "/local/support-mail?stored=true"),
      rawBody: Buffer.from(raw),
    });
    const { messageId } = JSON.parse(String(stored.body)) as { messageId: string };
    expect(await d.providers.blobs.bytes(`support-mail/${messageId}`)).toEqual(Buffer.from(raw));
    const listed = await handleRequest(
      d,
      request("GET", "/local/recorded/email?to=owner@writenow.test"),
    );
    const { emails } = JSON.parse(String(listed.body)) as {
      emails: { subject: string; replyTo: string; attachments: unknown[] }[];
    };
    expect(emails.map((email) => email.subject)).toEqual(["[Support] Help", "[Support] Help"]);
    expect(emails[0]?.replyTo).toBe("jane@example.com");
    expect(emails[0]?.attachments).toEqual([
      { filename: "note.txt", contentType: "text/plain", inline: false, size: 4 },
    ]);
  });

  it("runs a recorded scheduled share", async () => {
    const { deps: d } = deps();
    const reply = await handleRequest(d, request("POST", "/local/run/scheduled-share/nothing"));
    expect(reply.status).toBe(204);
  });

  it("passes through results without headers or body", async () => {
    const { deps: d } = deps({ routers: { health: () => Promise.resolve({ statusCode: 204 }) } });
    expect(await handleRequest(d, request("GET", "/v1/health"))).toEqual({
      status: 204,
      headers: {},
    });
  });
});

describe("createLocalServer", () => {
  let close: (() => Promise<void>) | undefined;

  afterEach(async () => {
    await close?.();
  });

  async function listen(d: ReturnType<typeof deps>["deps"]): Promise<string> {
    const server = createLocalServer(d);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    close = () =>
      new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  }

  it("serves HTTP with CORS for local web origins only", async () => {
    const base = await listen(deps().deps);
    const allowed = await fetch(`${base}/v1/health`, {
      headers: { origin: LOCAL_WEB_ORIGINS[0] ?? "" },
    });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    const other = await fetch(`${base}/v1/health`, { headers: { origin: "https://evil.example" } });
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
    const posted = await fetch(`${base}/local/reset`, { method: "POST", body: "{}" });
    expect(posted.status).toBe(204);
  });

  it("falls back to defaults for a request without method, URL or address", async () => {
    const server = createLocalServer(deps().deps);
    const writeHead = vi.fn();
    const ended = new Promise<string>((resolve) => {
      const response = {
        writeHead,
        end: (body: string) => {
          resolve(body);
        },
      };
      const request = {
        headers: {},
        socket: {},
        [Symbol.iterator]: () => [][Symbol.iterator](),
      };
      server.emit("request", request, response);
    });
    expect(await ended).toBe(
      JSON.stringify({ error: { code: "NOT_FOUND", message: "No route for GET /.", details: {} } }),
    );
    expect(writeHead).toHaveBeenCalledWith(404, { "content-type": "application/json" });
  });

  it("returns 500 in the error shape when a router throws", async () => {
    const { deps: d, entries } = deps({
      routers: { health: () => Promise.reject(new Error("boom")) },
    });
    const base = await listen(d);
    const reply = await fetch(`${base}/v1/health`);
    expect(reply.status).toBe(500);
    expect(await reply.json()).toMatchObject({ error: { code: "INTERNAL" } });
    expect(entries().some((entry) => entry["message"] === "local server failure")).toBe(true);
  });
});
