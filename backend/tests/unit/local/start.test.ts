import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startLocalServer } from "../../../src/local/start";
import { memoryLogger } from "../../support/events";

describe("startLocalServer", () => {
  it("listens on a free port and logs the URL", async () => {
    const { log, entries } = memoryLogger();
    const { server, port } = await startLocalServer({ APP_PRESET: "ci", APP_PORT: "0" }, log);
    expect(port).toBeGreaterThan(0);
    expect(entries().at(-1)).toMatchObject({ message: "local server listening", preset: "ci" });
    const response = await fetch(`http://127.0.0.1:${String(port)}/v1/health`);
    expect(response.status).toBe(200);
    await new Promise((resolve) => server.close(resolve));
  });

  it("rejects when the port is taken", async () => {
    const { log } = memoryLogger();
    const first = await startLocalServer({ APP_PORT: "0" }, log);
    await expect(startLocalServer({ APP_PORT: String(first.port) }, log)).rejects.toThrow(
      /EADDRINUSE/,
    );
    await new Promise((resolve) => first.server.close(resolve));
  });
});

describe("running start.ts directly", () => {
  const argv = process.argv;

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    process.argv = argv;
    process.exitCode = undefined;
    vi.doUnmock("../../../src/local/server");
    vi.resetModules();
  });

  function mockServer(listen: (port: number, host: string, ready: () => void) => void) {
    vi.doMock("../../../src/local/server", () => ({
      createLocalServer: () => ({ once: () => undefined, listen, address: () => null }),
    }));
  }

  it("starts the server when it is the entry script", async () => {
    const listen = vi.fn((_port: number, _host: string, ready: () => void) => {
      ready();
    });
    mockServer(listen);
    process.argv = ["node", "/repo/backend/src/local/start.ts"];
    await import("../../../src/local/start");
    await vi.waitFor(() => {
      expect(listen).toHaveBeenCalledWith(4000, "127.0.0.1", expect.any(Function));
    });
  });

  it("sets a failing exit code when settings are invalid", async () => {
    mockServer(() => undefined);
    vi.stubEnv("APP_PRESET", "nonsense");
    process.argv = ["node", "/repo/backend/src/local/start.ts"];
    await import("../../../src/local/start");
    await vi.waitFor(() => {
      expect(process.exitCode).toBe(1);
    });
    vi.unstubAllEnvs();
  });
});
