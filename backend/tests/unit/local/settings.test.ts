import { describe, expect, it } from "vitest";
import { loadSettings, PRESETS, SettingsError } from "../../../src/local/settings";

describe("loadSettings", () => {
  it("defaults to the local preset on port 4000", () => {
    expect(loadSettings({})).toEqual({ preset: "local", port: 4000, capabilities: PRESETS.local });
  });

  it.each(["local", "local-aws", "local-aws-auth", "ci"] as const)(
    "applies the %s preset",
    (preset) => {
      expect(loadSettings({ APP_PRESET: preset }).capabilities).toEqual(PRESETS[preset]);
    },
  );

  it("matches the preset table of the local development standard", () => {
    expect(PRESETS.ci).toEqual({
      storage: "memory",
      llm: "fake",
      auth: "mock",
      email: "recording",
      blobs: "memory",
      events: "inprocess",
      scheduler: "recording",
      idp: "memory",
      ocr: "fake",
    });
    expect(PRESETS.local.blobs).toBe("disk");
    expect(PRESETS["local-aws-auth"].auth).toBe("cognito-test");
  });

  it("lets an explicit variable override its preset", () => {
    const settings = loadSettings({ APP_PRESET: "ci", APP_LLM: "bedrock", APP_PORT: "0" });
    expect(settings.capabilities.llm).toBe("bedrock");
    expect(settings.capabilities.storage).toBe("memory");
    expect(settings.port).toBe(0);
  });

  it("names the variable that is invalid", () => {
    expect(() => loadSettings({ APP_PRESET: "prod" })).toThrow(SettingsError);
    expect(() => loadSettings({ APP_STORAGE: "postgres" })).toThrow(/APP_STORAGE='postgres'/);
    expect(() => loadSettings({ APP_PORT: "70000" })).toThrow(/APP_PORT/);
  });
});
