import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { App } from "aws-cdk-lib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp, webDistDirFor } from "../../lib/app";
import { WEB_DIST_DIR } from "../../lib/paths";
import { testApp, UNIT_CONTEXT, WEB_FIXTURE } from "../testApp";

describe("buildApp", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("creates the pipeline stack in us-east-1 holding Test and Prod", () => {
    const pipeline = buildApp(testApp({ ...UNIT_CONTEXT, "writenow:webDistDir": WEB_FIXTURE }));
    expect(pipeline.stackName).toBe("WriteNowPipeline");
    expect(pipeline.region).toBe("us-east-1");
    expect(pipeline.delivery.stages.map((stage) => stage.stageName)).toEqual(["Test", "Prod"]);
  });

  it("publishes web-app/dist unless context names another build", () => {
    expect(webDistDirFor(new App())).toBe(WEB_DIST_DIR);
    expect(webDistDirFor(testApp({ "writenow:webDistDir": WEB_FIXTURE }))).toBe(WEB_FIXTURE);
  });

  it("is what bin/app.ts runs", async () => {
    vi.stubEnv("CDK_OUTDIR", mkdtempSync(join(tmpdir(), "writenow-bin-")));
    vi.stubEnv(
      "CDK_CONTEXT_JSON",
      JSON.stringify({ ...UNIT_CONTEXT, "writenow:webDistDir": WEB_FIXTURE }),
    );
    await expect(import("../../bin/app")).resolves.toBeDefined();
  });
});
