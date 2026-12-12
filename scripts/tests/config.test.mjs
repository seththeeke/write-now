import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { loadConfig, orderedPackages, validateConfig, writeConfig } from "../lib/config.mjs";
import { tempRepo, VALID_CONFIG } from "./helpers.mjs";

describe("validateConfig", () => {
  it("accepts the valid fixture and the committed config", () => {
    assert.deepEqual(validateConfig(VALID_CONFIG), []);
    assert.deepEqual(validateConfig(loadConfig()), []);
  });

  it("rejects a non-object", () => {
    assert.deepEqual(validateConfig([]), ["The config must be a JSON object."]);
  });

  it("names every bad field", () => {
    const errors = validateConfig({
      projectName: "acme",
      projectSlug: "Acme",
      aws: { profile: "bad profile", region: "east" },
      domain: { name: "Not A Domain", hostedZoneId: "x" },
      alertEmail: "nope",
      github: { repository: "no-slash", branch: "" },
      pipeline: { triggerOnPush: "yes" },
      budget: { monthlyUsd: 0 },
      packages: ["Backend", "cdk", "cdk"],
    });
    assert.equal(errors.length, 13);
  });

  it("requires domain, aws, github, pipeline, budget and packages objects", () => {
    const errors = validateConfig({ projectName: "Acme", projectSlug: "acme", alertEmail: null });
    assert.ok(errors.some((error) => error.startsWith("domain must be")));
    assert.ok(errors.some((error) => error.startsWith("packages must be")));
  });

  it("rejects a hosted zone without a domain", () => {
    const errors = validateConfig({ ...VALID_CONFIG, domain: { name: null, hostedZoneId: "Z0123456789ABC" } });
    assert.deepEqual(errors, ["domain.hostedZoneId requires domain.name."]);
  });

  it("accepts a missing or named agent profile and rejects a bad one", () => {
    assert.deepEqual(validateConfig({ ...VALID_CONFIG, aws: { ...VALID_CONFIG.aws, agentProfile: null } }), []);
    assert.deepEqual(validateConfig({ ...VALID_CONFIG, aws: { ...VALID_CONFIG.aws, agentProfile: "acme-read-only" } }), []);
    assert.deepEqual(validateConfig({ ...VALID_CONFIG, aws: { ...VALID_CONFIG.aws, agentProfile: "bad profile" } }), [
      "aws.agentProfile must be null or a named AWS CLI profile.",
    ]);
  });

  it("accepts a full domain", () => {
    assert.deepEqual(validateConfig({ ...VALID_CONFIG, domain: { name: "acme.com", hostedZoneId: "Z0123456789ABC" } }), []);
  });
});

describe("loadConfig and writeConfig", () => {
  it("round-trips a config", () => {
    const root = tempRepo();
    writeConfig({ ...VALID_CONFIG, projectName: "Other" }, root);
    assert.equal(loadConfig(root).projectName, "Other");
    assert.ok(readFileSync(join(root, "blueprint.config.json"), "utf8").endsWith("}\n"));
  });

  it("throws with the problems listed", () => {
    const root = tempRepo({ "blueprint.config.json": { ...VALID_CONFIG, projectName: "x" } });
    assert.throws(() => loadConfig(root), /projectName must be PascalCase/);
  });
});

describe("orderedPackages", () => {
  it("puts known packages in run order, then the rest as listed", () => {
    assert.deepEqual(orderedPackages({ packages: ["mobile-app", "tools", "cdk", "backend"] }), ["backend", "cdk", "mobile-app", "tools"]);
  });
});
