import { describe, expect, it, vi } from "vitest";
import config, { liveBundleGuard } from "../../vite.config.ts";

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
