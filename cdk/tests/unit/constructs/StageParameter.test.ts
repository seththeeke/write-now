import { describe, it } from "vitest";
import { StageParameter } from "../../../lib/constructs/StageParameter";
import { template, testStack } from "../../testApp";

describe("StageParameter", () => {
  it("writes /<slug>/<stage>/<name>", () => {
    const stack = testStack();
    new StageParameter(stack, "Marker", {
      stage: "Prod",
      name: "stateful-stack",
      value: "Prod",
      description: "Marks the stage's stateful stack as deployed.",
    });
    template(stack).hasResourceProperties("AWS::SSM::Parameter", {
      Name: "/write-now/prod/stateful-stack",
      Value: "Prod",
      Type: "String",
    });
  });
});
