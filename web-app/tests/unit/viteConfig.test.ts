import { describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import config, { liveBundleGuard, localStationery } from "../../vite.config.ts";

type Hooks = {
  configResolved: (config: { env: Record<string, string> }) => void;
  generateBundle: (
    this: { error: (message: string) => never },
    options: unknown,
    bundle: Record<string, unknown>,
  ) => void;
};

function guard(mode: string) {
  const plugin = liveBundleGuard() as unknown as Hooks & { apply: string; name: string };
  plugin.configResolved({ env: { VITE_DATA_MODE: mode } });
  const error = vi.fn((message: string) => {
    throw new Error(message);
  });
  const run = (bundle: Record<string, unknown>) => {
    plugin.generateBundle.call({ error }, {}, bundle);
  };
  return { plugin, run, error };
}

const leaky = {
  "index.js": {
    type: "chunk",
    modules: { "/repo/web-app/src/main.tsx": {}, "/repo/web-app/test-data/health.ts": {} },
  },
  "index.css": { type: "asset" },
};

describe("liveBundleGuard", () => {
  it("applies to builds only", () => {
    expect(guard("live").plugin).toMatchObject({ name: "live-bundle-guard", apply: "build" });
  });

  it("fails a live build that contains test data", () => {
    expect(() => {
      guard("live").run(leaky);
    }).toThrow("Live bundle includes test data:\n  /repo/web-app/test-data/health.ts");
  });

  it("passes a clean live build and any memory build", () => {
    const clean = { "index.js": { type: "chunk", modules: { "/repo/web-app/src/main.tsx": {} } } };
    expect(() => {
      guard("live").run(clean);
    }).not.toThrow();
    expect(() => {
      guard("memory").run(leaky);
    }).not.toThrow();
  });
});

describe("vite config", () => {
  it("aliases the backend API models and serves on port 5173", () => {
    expect(config.resolve?.alias).toMatchObject({
      "@api-models": expect.stringMatching(/backend\/src\/models\/api$/) as unknown,
    });
    expect(config.server).toMatchObject({ port: 5173, strictPort: true });
  });
});

describe("localStationery", () => {
  type Middleware = (
    request: { url?: string },
    response: {
      statusCode: number;
      setHeader: (n: string, v: string) => void;
      end: (b?: unknown) => void;
    },
    next: () => void,
  ) => void;

  function middleware(root: string): Middleware {
    let handler: Middleware | undefined;
    const plugin = localStationery(root) as unknown as {
      apply: string;
      configureServer: (server: {
        middlewares: { use: (path: string, fn: Middleware) => void };
      }) => void;
    };
    expect(plugin.apply).toBe("serve");
    plugin.configureServer({
      middlewares: {
        use: (path, fn) => {
          expect(path).toBe("/stationery");
          handler = fn;
        },
      },
    });
    if (handler === undefined) throw new Error("no middleware");
    return handler;
  }

  async function serve(url: string | undefined) {
    const handle = middleware(fixtureRoot);
    const next = vi.fn();
    const response = { statusCode: 200, setHeader: vi.fn(), end: vi.fn() };
    handle(url === undefined ? {} : { url }, response, next);
    await vi.waitFor(() => {
      expect(response.end.mock.calls.length + next.mock.calls.length).toBeGreaterThan(0);
    });
    return { response, next };
  }

  const fixtureRoot = mkdtempSync(join(tmpdir(), "stationery-"));
  mkdirSync(join(fixtureRoot, "alphabet"));
  writeFileSync(join(fixtureRoot, "alphabet", "A.png"), "png");

  it("serves PNG files under the stationery root", async () => {
    const { response } = await serve("/alphabet/A.png?v=1");
    expect(response.setHeader).toHaveBeenCalledWith("content-type", "image/png");
    expect(response.end).toHaveBeenCalledWith(Buffer.from("png"));
  });

  it("answers 404 for a missing file and passes on other paths", async () => {
    const missing = await serve("/alphabet/none.png");
    expect(missing.response.statusCode).toBe(404);
    expect((await serve("/../secret.png")).next).toHaveBeenCalledOnce();
    expect((await serve("/alphabet/notes.txt")).next).toHaveBeenCalledOnce();
    expect((await serve(undefined)).next).toHaveBeenCalledOnce();
  });

  it("is registered in the config", () => {
    const names = (config.plugins ?? []).flat().map((plugin) => (plugin as { name?: string }).name);
    expect(names).toContain("local-stationery");
  });
});
