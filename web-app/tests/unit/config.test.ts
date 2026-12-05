import { describe, expect, it, vi } from "vitest";
import { ConfigError, loadConfig } from "../../src/config";
import { jsonResponse } from "./support/render";

function fetchFrom(files: Record<string, Response | Error>) {
  return vi.fn((path: string) => {
    const file = files[path];
    if (file === undefined) return Promise.resolve(new Response("", { status: 404 }));
    return file instanceof Error ? Promise.reject(file) : Promise.resolve(file);
  });
}

const COGNITO = {
  mode: "cognito",
  region: "us-east-1",
  userPoolId: "us-east-1_x",
  userPoolClientId: "c",
};
const DEV = { mode: "dev" };

describe("loadConfig", () => {
  it("reads /config.json without caching", async () => {
    const fetchFn = fetchFrom({
      "/config.json": jsonResponse(200, {
        stage: "TEST",
        apiUrl: "https://api.test.writenow.social",
        auth: COGNITO,
      }),
    });
    await expect(loadConfig(fetchFn)).resolves.toEqual({
      stage: "TEST",
      apiUrl: "https://api.test.writenow.social",
      auth: COGNITO,
    });
    expect(fetchFn).toHaveBeenCalledWith("/config.json", { cache: "no-store" });
  });

  it("merges /config.local.json over it", async () => {
    const fetchFn = fetchFrom({
      "/config.json": jsonResponse(200, {
        stage: "LOCAL",
        apiUrl: "http://localhost:4000",
        auth: DEV,
      }),
      "/config.local.json": jsonResponse(200, { apiUrl: "http://localhost:4100" }),
    });
    await expect(loadConfig(fetchFn)).resolves.toEqual({
      stage: "LOCAL",
      apiUrl: "http://localhost:4100",
      auth: DEV,
    });
  });

  it("ignores a local override that is not an object or cannot be read", async () => {
    const base = { stage: "PROD", apiUrl: "https://api.writenow.social", auth: COGNITO };
    await expect(
      loadConfig(
        fetchFrom({
          "/config.json": jsonResponse(200, base),
          "/config.local.json": jsonResponse(200, 5),
        }),
      ),
    ).resolves.toEqual(base);
    await expect(
      loadConfig(
        fetchFrom({
          "/config.json": jsonResponse(200, base),
          "/config.local.json": new Error("offline"),
        }),
      ),
    ).resolves.toEqual(base);
  });

  it("fails with a ConfigError when the config is missing, unreadable or invalid", async () => {
    await expect(loadConfig(fetchFrom({}))).rejects.toThrow(
      new ConfigError("/config.json returned 404."),
    );
    await expect(loadConfig(fetchFrom({ "/config.json": new Error("offline") }))).rejects.toThrow(
      "/config.json could not be read.",
    );
    await expect(
      loadConfig(
        fetchFrom({ "/config.json": jsonResponse(200, { stage: "STAGING", apiUrl: "nope" }) }),
      ),
    ).rejects.toThrow("/config.json is invalid: stage, apiUrl, auth.");
  });

  it("uses the browser fetch by default", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("", { status: 500 }));
    await expect(loadConfig()).rejects.toThrow(ConfigError);
    fetchSpy.mockRestore();
  });
});
