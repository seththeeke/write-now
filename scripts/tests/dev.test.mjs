import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { selectProcesses, serverEnv, startable } from "../dev.mjs";
import { tempRepo, VALID_CONFIG } from "./helpers.mjs";

describe("selectProcesses", () => {
  const root = "/work/acme";

  it("picks local servers in this checkout and port holders inside it", () => {
    const psLines = [
      "  101 node /work/acme/backend/node_modules/.bin/tsx src/local/start.ts",
      "  102 node /work/other/web-app/node_modules/.bin/vite",
      "  103 node /work/acme/web-app/node_modules/.bin/vite --force",
      "  104 /bin/zsh",
      "garbage",
      "  105 node /work/acme/web-app/node_modules/.bin/vite",
    ];
    const cwds = { 201: "/work/acme/backend", 202: "/elsewhere", 203: "/work/acme" };
    const chosen = selectProcesses({ psLines, root, portPids: [201, 202, 203, 204, 105], cwdOf: (pid) => cwds[pid] ?? null, self: 105 });
    assert.deepEqual(chosen, [101, 103, 201, 203]);
  });

  it("defaults to no port holders", () => {
    assert.deepEqual(selectProcesses({ psLines: [], root, self: 1 }), []);
  });
});

describe("serverEnv", () => {
  it("passes the environment through without a preset", () => {
    assert.deepEqual(serverEnv([], { A: "1" }, VALID_CONFIG), { A: "1" });
  });

  it("sets the preset and, for AWS presets, the project profile", () => {
    assert.deepEqual(serverEnv(["--preset", "ci"], {}, VALID_CONFIG), { APP_PRESET: "ci" });
    assert.deepEqual(serverEnv(["--preset", "local-aws"], {}, VALID_CONFIG), { APP_PRESET: "local-aws", AWS_PROFILE: "acme", AWS_REGION: "us-east-1" });
  });

  it("rejects an unknown preset", () => {
    assert.throws(() => serverEnv(["--preset", "prod"], {}, VALID_CONFIG), /Unknown preset 'prod'/);
  });
});

describe("startable", () => {
  it("lists servers whose package defines the script", () => {
    const root = tempRepo({ "backend/package.json": { scripts: { "dev:server": "tsx src/local/start.ts" } }, "web-app/package.json": {} });
    assert.deepEqual(startable(root).map((server) => server.name), ["api"]);
    assert.deepEqual(startable(tempRepo()), []);
  });
});
