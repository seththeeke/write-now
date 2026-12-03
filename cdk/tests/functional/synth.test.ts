import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { App } from "aws-cdk-lib";
import { describe, expect, it } from "vitest";
import { applyNag, findings } from "../../lib/nag";
import { WriteNowStage } from "../../lib/stage";
import { UNIT_CONTEXT, WEB_FIXTURE } from "../testApp";

/*
 * The whole app synthesized as the pipeline does: Lambda handlers bundled with
 * esbuild, every stage, and cdk-nag as a validation plugin that fails synth on
 * any unacknowledged finding.
 */
describe("synth", () => {
  it("synthesizes Test and Prod with bundled handlers and zero cdk-nag findings", () => {
    const context = Object.fromEntries(
      Object.entries(UNIT_CONTEXT).filter(([key]) => key !== "aws:cdk:bundling-stacks"),
    );
    const app = new App({ context, outdir: mkdtempSync(join(tmpdir(), "writenow-synth-")) });
    const stages = (["Test", "Prod"] as const).map(
      (stage) =>
        new WriteNowStage(app, stage, {
          stage,
          env: { region: "us-east-1" },
          webDistDir: WEB_FIXTURE,
        }),
    );
    applyNag(app);
    expect(() => app.synth()).not.toThrow();
    for (const stage of stages) {
      expect(findings(stage.stateful)).toEqual([]);
      expect(findings(stage.app)).toEqual([]);
      const names = stage.synth().stacks.map((stack) => stack.stackName);
      expect(names).toEqual([
        `WriteNowStateful-${stage.stageName}`,
        `WriteNowApp-${stage.stageName}`,
      ]);
    }
  });
});
