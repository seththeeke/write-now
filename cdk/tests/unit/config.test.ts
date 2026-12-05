import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import {
  bucketName,
  CONFIG,
  domainNames,
  isProd,
  readConfig,
  resourceName,
  stackName,
  STAGES,
  stageValue,
  type BlueprintConfig,
} from "../../lib/config";

const noDomain: BlueprintConfig = { ...CONFIG, domain: { name: null, hostedZoneId: null } };

describe("config", () => {
  it("reads WriteNow's blueprint.config.json", () => {
    expect(CONFIG.projectName).toBe("WriteNow");
    expect(CONFIG.projectSlug).toBe("write-now");
    expect(CONFIG.aws).toEqual({ profile: "writenow", region: "us-east-1" });
    expect(CONFIG.github.branch).toBe("master");
    expect(CONFIG.pipeline.triggerOnPush).toBe(false);
  });

  it("rejects an invalid config", () => {
    const dir = mkdtempSync(join(tmpdir(), "writenow-config-"));
    const file = join(dir, "blueprint.config.json");
    writeFileSync(file, JSON.stringify({ ...CONFIG, projectName: "writenow" }));
    expect(() => readConfig(pathToFileURL(file))).toThrow();
  });

  it("names stages, resources, stacks and buckets", () => {
    expect(STAGES).toEqual(["Test", "Prod"]);
    expect(resourceName("Api", "Test")).toBe("WriteNow-Api-Test");
    expect(stackName("Stateful", "Prod")).toBe("WriteNowStateful-Prod");
    expect(bucketName("Web", "Prod", "123456789012")).toBe("write-now-web-prod-123456789012");
    expect(isProd("Prod")).toBe(true);
    expect(isProd("Test")).toBe(false);
    expect(stageValue("Test")).toBe("TEST");
    expect(stageValue("Prod")).toBe("PROD");
  });
});

describe("domainNames", () => {
  it("gives Test its domain from the first deploy", () => {
    expect(domainNames("Test")).toEqual({
      site: "test.writenow.social",
      api: "api.test.writenow.social",
      hostedZoneId: "Z04105073OCGYXR1QZ3PF",
      zoneName: "writenow.social",
    });
  });

  it("gives Prod no domain until the cutover completes, which it has", () => {
    expect(domainNames("Prod")).toEqual(domainNames("Prod", CONFIG, true));
    expect(domainNames("Prod", CONFIG, false)).toBeNull();
    expect(domainNames("Prod", CONFIG, true)).toEqual({
      site: "writenow.social",
      api: "api.writenow.social",
      hostedZoneId: "Z04105073OCGYXR1QZ3PF",
      zoneName: "writenow.social",
    });
  });

  it("gives no domain when the config has none", () => {
    expect(domainNames("Test", noDomain)).toBeNull();
    expect(domainNames("Prod", noDomain, true)).toBeNull();
  });
});
