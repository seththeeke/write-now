import {
  DeleteStackCommand,
  ListStackResourcesCommand,
  DescribeStacksCommand,
  GetTemplateCommand,
} from "@aws-sdk/client-cloudformation";
import { beforeEach, describe, expect, it } from "vitest";
import { indexDefinition } from "../../../cutover/legacy";
import {
  deleteStack,
  deletionPolicies,
  stackResources,
  stackStatus,
  template,
} from "../../../cutover/steps/stacks";
import { fakeContext, mocks, resetMocks } from "./support";

describe("stack helpers", () => {
  beforeEach(resetMocks);

  it("read empty answers as nothing, and default an unset deletion policy to Delete", async () => {
    mocks.cloudformation.on(DescribeStacksCommand).resolves({});
    mocks.cloudformation.on(ListStackResourcesCommand).resolves({});
    mocks.cloudformation.on(GetTemplateCommand).resolves({});
    const context = fakeContext();
    expect(await stackStatus(context, "s")).toBeUndefined();
    expect(await stackResources(context, "s")).toEqual([]);
    expect(await template(context, "s")).toEqual({});
    mocks.cloudformation
      .on(GetTemplateCommand)
      .resolves({ TemplateBody: JSON.stringify({ Resources: { A: { Type: "X" } } }) });
    mocks.cloudformation.on(ListStackResourcesCommand).resolves({
      StackResourceSummaries: [
        { LogicalResourceId: "A", PhysicalResourceId: "a" },
        { LogicalResourceId: "B", PhysicalResourceId: "b" },
        { LogicalResourceId: "A" },
      ] as never,
    });
    expect([...(await deletionPolicies(context))]).toEqual([["a", "Delete"]]);
  });

  it("list every resource across pages", async () => {
    mocks.cloudformation
      .on(ListStackResourcesCommand)
      .resolvesOnce({
        StackResourceSummaries: [{ LogicalResourceId: "A" } as never],
        NextToken: "n",
      })
      .resolves({ StackResourceSummaries: [{ LogicalResourceId: "B" } as never] });
    expect(
      (await stackResources(fakeContext(), "s")).map((resource) => resource.LogicalResourceId),
    ).toEqual(["A", "B"]);
    expect(
      mocks.cloudformation.commandCalls(ListStackResourcesCommand)[1]?.args[0].input.NextToken,
    ).toBe("n");
  });

  it("delete a stack retaining named resources", async () => {
    mocks.cloudformation.on(DeleteStackCommand).resolves({});
    mocks.cloudformation
      .on(DescribeStacksCommand)
      .rejects(new Error("Stack with id s does not exist"));
    expect(await deleteStack(fakeContext(), "s", ["Bucket"])).toBe("DELETE_COMPLETE");
    expect(mocks.cloudformation.commandCalls(DeleteStackCommand)[0]?.args[0].input).toEqual({
      StackName: "s",
      RetainResources: ["Bucket"],
    });
  });

  it("name every new index from the shared table definition", () => {
    expect(indexDefinition("DocumentTable", "ReceiverEmailIndex").sortKey?.name).toBe(
      "sentTimestamp",
    );
    expect(() => indexDefinition("DocumentTable", "Nope")).toThrow(
      "No index Nope on DocumentTable.",
    );
    expect(() => indexDefinition("Nope", "EmailIndex")).toThrow("No index EmailIndex on Nope.");
  });
});
