import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { App } from "aws-cdk-lib";
import { describe, expect, it } from "vitest";
import { buildApp } from "../../lib/app";
import { findings } from "../../lib/nag";
import { UNIT_CONTEXT, WEB_FIXTURE } from "../testApp";

/*
 * The whole app synthesized as the pipeline does (bin/app.ts): the pipeline
 * stack with both stages, Lambda handlers bundled with esbuild, and cdk-nag as
 * a validation plugin that fails synth on any unacknowledged finding.
 */
describe("synth", () => {
  it("synthesizes the pipeline, Test and Prod with bundled handlers and zero cdk-nag findings", () => {
    const context = Object.fromEntries(
      Object.entries(UNIT_CONTEXT).filter(([key]) => key !== "aws:cdk:bundling-stacks"),
    );
    const app = new App({
      context: { ...context, "writenow:webDistDir": WEB_FIXTURE },
      outdir: mkdtempSync(join(tmpdir(), "writenow-synth-")),
    });
    const pipeline = buildApp(app);
    const assembly = app.synth();
    expect(assembly.stacks.map((stack) => stack.stackName)).toEqual(["WriteNowPipeline"]);
    expect(findings(pipeline)).toEqual([]);
    for (const stage of pipeline.delivery.stages) {
      expect(findings(stage.stateful)).toEqual([]);
      expect(findings(stage.app)).toEqual([]);
      expect(stage.synth().stacks.map((stack) => stack.stackName)).toEqual([
        `WriteNowStateful-${stage.stageName}`,
        `WriteNowApp-${stage.stageName}`,
      ]);
    }
  });

  it("synthesizes the Prod import of the legacy tables and buckets with zero cdk-nag findings", () => {
    const context = Object.fromEntries(
      Object.entries(UNIT_CONTEXT).filter(([key]) => key !== "aws:cdk:bundling-stacks"),
    );
    const app = new App({
      context: { ...context, "writenow:webDistDir": WEB_FIXTURE, importLegacy: "true" },
      outdir: mkdtempSync(join(tmpdir(), "writenow-import-")),
    });
    const pipeline = buildApp(app);
    app.synth();
    const prod = pipeline.delivery.stages.find((stage) => stage.stageName === "Prod");
    expect(Object.keys(prod?.stateful.importMapping ?? {})).toHaveLength(7);
    expect(findings(prod?.stateful ?? pipeline)).toEqual([]);
    expect(findings(prod?.app ?? pipeline)).toEqual([]);
  });
});
