import { describe, expect, it } from "vitest";
import { WEB_DIST_DIR } from "../../lib/paths";
import { webDistDirFor, WriteNowStage } from "../../lib/stage";
import { testApp, WEB_FIXTURE } from "../testApp";

describe("WriteNowStage", () => {
  it("holds the stateful then app stack with stage-suffixed names and tags", () => {
    const stage = new WriteNowStage(testApp(), "Test", {
      stage: "Test",
      env: { region: "us-east-1" },
      webDistDir: WEB_FIXTURE,
    });
    expect(stage.stateful.stackName).toBe("WriteNowStateful-Test");
    expect(stage.app.stackName).toBe("WriteNowApp-Test");
    const assembly = stage.synth();
    const stack = assembly.getStackByName("WriteNowApp-Test");
    expect(stack.tags).toMatchObject({ Project: "WriteNow", Stage: "Test" });
  });

  it("passes a domain override through and defaults to web-app/dist", () => {
    const stage = new WriteNowStage(testApp(), "Prod", {
      stage: "Prod",
      env: { region: "us-east-1" },
      webDistDir: WEB_FIXTURE,
      domain: null,
    });
    expect(stage.app.webUrl).toBeDefined();
    expect(webDistDirFor(undefined)).toBe(WEB_DIST_DIR);
    expect(webDistDirFor(WEB_FIXTURE)).toBe(WEB_FIXTURE);
  });
});
