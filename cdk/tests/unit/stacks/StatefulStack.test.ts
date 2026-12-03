import { describe, expect, it } from "vitest";
import { StatefulStack } from "../../../lib/stacks/StatefulStack";
import { template, testApp } from "../../testApp";

describe("StatefulStack", () => {
  it.each([
    ["Test", false],
    ["Prod", true],
  ] as const)(
    "in %s holds the stage marker; termination protection %s",
    (stage, protectedStack) => {
      const stack = new StatefulStack(testApp(), "Stateful", {
        stage,
        env: { region: "us-east-1" },
      });
      expect(stack.terminationProtection).toBe(protectedStack);
      template(stack).hasResourceProperties("AWS::SSM::Parameter", {
        Name: `/write-now/${stage.toLowerCase()}/stateful-stack`,
      });
    },
  );
});
