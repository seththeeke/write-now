import { afterEach, describe, expect, it, vi } from "vitest";
import type { StageConfig } from "../../../src/config";
import { createServices } from "../../../src/services/createServices";
import { jsonResponse } from "../support/render";

const config: StageConfig = {
  stage: "TEST",
  apiUrl: "https://api.test.writenow.social",
  auth: { mode: "dev" },
};
const cognito: StageConfig = {
  ...config,
  auth: {
    mode: "cognito",
    region: "us-east-1",
    userPoolId: "us-east-1_test",
    userPoolClientId: "client",
  },
};

describe("createServices", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("builds memory services with dev sign-in in memory mode", async () => {
    vi.stubEnv("VITE_DATA_MODE", "memory");
    const services = await createServices(config);
    await expect(services.health.check()).resolves.toEqual({ status: "OK", stage: "LOCAL" });
    expect(services.auth.devUsers().length).toBeGreaterThan(0);
  });

  it("builds live services against the stage API, signed in through Cognito", async () => {
    vi.stubEnv("VITE_DATA_MODE", "live");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "OK", stage: "TEST" }));
    const services = await createServices(cognito);
    await services.health.check();
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.test.writenow.social/v1/health",
      expect.anything(),
    );
    expect(services.auth.devUsers()).toEqual([]);
  });

  it("uses dev sign-in against the local server in development builds, and refuses it in production builds", async () => {
    vi.stubEnv("VITE_DATA_MODE", "live");
    const services = await createServices(config);
    expect(services.auth.devUsers().length).toBeGreaterThan(0);
    await services.auth.signInAs(
      services.auth.devUsers()[0] ?? { id: "x", email: "x@y.z", label: "x", tier: "USER" },
    );
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "OK" }));
    await services.account.me().catch(() => undefined);
    const init = fetchSpy.mock.calls[0]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>)["x-dev-caller"]).toBe(
      "USER:dev-author:author@writenow.test",
    );
    vi.stubEnv("DEV", false);
    await expect(createServices(config)).rejects.toThrow(
      "auth mode dev needs a development build.",
    );
  });
});
