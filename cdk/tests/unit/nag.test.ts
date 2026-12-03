import { CfnBucket } from "aws-cdk-lib/aws-s3";
import { describe, expect, it } from "vitest";
import { acknowledge, applyNag, findings } from "../../lib/nag";
import { testApp, testStack } from "../testApp";

/* A bucket without encryption or SSL enforcement, which AwsSolutions flags. */
function looseBucket() {
  const stack = testStack();
  const bucket = new CfnBucket(stack, "Loose", {});
  return { stack, bucket };
}

describe("nag", () => {
  it("reports findings under a scope", () => {
    const { stack } = looseBucket();
    expect(findings(stack)).toEqual(
      expect.arrayContaining(["AwsSolutions-S1", "AwsSolutions-S10"]),
    );
  });

  it("acknowledges findings with a reason", () => {
    const { stack, bucket } = looseBucket();
    acknowledge(bucket, [
      { id: "AwsSolutions-S1", reason: "Test fixture bucket that is never deployed." },
      { id: "AwsSolutions-S10", reason: "Test fixture bucket that is never deployed." },
    ]);
    expect(findings(stack)).not.toContain("AwsSolutions-S1");
    expect(findings(stack)).not.toContain("AwsSolutions-S10");
  });

  it("refuses an acknowledgment without a specific reason", () => {
    const { bucket } = looseBucket();
    expect(() => {
      acknowledge(bucket, [{ id: "AwsSolutions-S1", reason: "ok" }]);
    }).toThrow("Acknowledgment of AwsSolutions-S1 needs a specific reason.");
  });

  it("fails synth on an unacknowledged finding", () => {
    const app = testApp();
    const stack = testStack(app);
    new CfnBucket(stack, "Loose", {});
    applyNag(app);
    expect(() => app.synth()).toThrow();
  });
});
