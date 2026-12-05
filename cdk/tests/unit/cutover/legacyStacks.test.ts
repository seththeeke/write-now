import {
  CreateChangeSetCommand,
  DeleteChangeSetCommand,
  DeleteStackCommand,
  DescribeChangeSetCommand,
  ListStackResourcesCommand,
  DescribeStacksCommand,
  ExecuteChangeSetCommand,
  GetTemplateCommand,
} from "@aws-sdk/client-cloudformation";
import { CreateInvalidationCommand } from "@aws-sdk/client-cloudfront";
import { CopyObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteLegacyApi,
  deleteLegacyWeb,
  maintenance,
  retainPolicies,
} from "../../../cutover/steps/legacyStacks";
import { fakeContext, mocks, resetMocks } from "./support";

const PAGE = { "cdk/cutover/maintenance.html": "<p>Moving</p>" };
const missing = new Error("Stack with id x does not exist");

/** The legacy API stack: three buckets with policies, and one unrelated policy. */
function legacyApi(retained = false): void {
  const policy = (bucket: string) => ({
    Type: "AWS::S3::BucketPolicy",
    Properties: { Bucket: { Ref: bucket } },
    ...(retained ? { DeletionPolicy: "Retain" } : {}),
  });
  mocks.cloudformation.on(GetTemplateCommand).resolves({
    TemplateBody: JSON.stringify({
      Resources: {
        Stationery: { Type: "AWS::S3::Bucket" },
        StationeryPolicy: policy("Stationery"),
        Qr: { Type: "AWS::S3::Bucket" },
        QrPolicy: policy("Qr"),
        Imports: { Type: "AWS::S3::Bucket" },
        ImportsPolicy: policy("Imports"),
        Other: { Type: "AWS::S3::Bucket" },
        OtherPolicy: { Type: "AWS::S3::BucketPolicy", Properties: { Bucket: "literal" } },
      },
    }),
  });
  mocks.cloudformation.on(ListStackResourcesCommand).resolves({
    StackResourceSummaries: [
      { LogicalResourceId: "Stationery", PhysicalResourceId: "stationary-bucket" },
      { LogicalResourceId: "Qr", PhysicalResourceId: "write-now-qr-code-bucket" },
      { LogicalResourceId: "Imports", PhysicalResourceId: "write-now-import-letter-bucket" },
      { LogicalResourceId: "Other", PhysicalResourceId: "other" },
      {
        LogicalResourceId: "Attachments",
        PhysicalResourceId: "write-now-attachments-prod-1",
        ResourceType: "AWS::S3::Bucket",
      },
      { PhysicalResourceId: "write-now-qr-code-bucket" },
      {},
    ] as never,
  });
}

const modify = (id: string, replacement = "False") => ({
  ResourceChange: {
    Action: "Modify" as const,
    LogicalResourceId: id,
    Replacement: replacement as never,
  },
});

describe("legacy stack steps", () => {
  beforeEach(resetMocks);

  it("maintenance keeps the legacy page once, serves the maintenance page and invalidates", async () => {
    mocks.cloudformation.on(ListStackResourcesCommand).resolves({
      StackResourceSummaries: [
        { ResourceType: "AWS::CloudFront::Distribution", PhysicalResourceId: "D1" },
      ] as never,
    });
    mocks.s3.on(HeadObjectCommand).rejectsOnce(new Error("NotFound")).resolves({});
    mocks.s3.on(CopyObjectCommand).resolves({});
    mocks.s3.on(PutObjectCommand).resolves({});
    mocks.cloudfront.on(CreateInvalidationCommand).resolves({});
    expect(await maintenance(fakeContext({ files: PAGE }))).toEqual({ distribution: "D1" });
    await maintenance(fakeContext({ files: PAGE }));
    expect(mocks.s3.commandCalls(CopyObjectCommand)).toHaveLength(1);
    expect(mocks.s3.commandCalls(PutObjectCommand)[0]?.args[0].input).toMatchObject({
      Bucket: "writenow.social",
      Key: "index.html",
      Body: "<p>Moving</p>",
    });
    expect(
      mocks.cloudfront.commandCalls(CreateInvalidationCommand)[0]?.args[0].input.DistributionId,
    ).toBe("D1");
    await expect(maintenance(fakeContext())).rejects.toThrow("maintenance.html is missing");
    mocks.cloudformation.on(ListStackResourcesCommand).resolves({});
    await expect(maintenance(fakeContext({ files: PAGE }))).rejects.toThrow("has no distribution");
  });

  it("retain-policies changes only the three bucket policies, after confirmation", async () => {
    legacyApi();
    mocks.cloudformation.on(CreateChangeSetCommand).resolves({});
    mocks.cloudformation
      .on(DescribeChangeSetCommand)
      .resolvesOnce({ Status: "CREATE_PENDING" })
      .resolves({
        Status: "CREATE_COMPLETE",
        Changes: [modify("StationeryPolicy"), modify("QrPolicy"), modify("ImportsPolicy")],
      });
    mocks.cloudformation.on(ExecuteChangeSetCommand).resolves({});
    mocks.s3.on(PutObjectCommand).resolves({});
    mocks.cloudformation
      .on(DescribeStacksCommand)
      .resolvesOnce({
        Stacks: [{ Parameters: [{ ParameterKey: "AssetKey", ParameterValue: "v1" }] } as never],
      })
      .resolvesOnce({})
      .resolvesOnce({ Stacks: [{ StackStatus: "UPDATE_IN_PROGRESS" } as never] })
      .resolves({ Stacks: [{ StackStatus: "UPDATE_COMPLETE" } as never] });
    const context = fakeContext();
    expect(await retainPolicies(context)).toEqual({
      policies: ["StationeryPolicy", "QrPolicy", "ImportsPolicy"],
    });
    const upload = mocks.s3.commandCalls(PutObjectCommand)[0]?.args[0].input;
    expect(upload?.Bucket).toBe("write-now-attachments-prod-1");
    expect(
      mocks.cloudformation.commandCalls(CreateChangeSetCommand)[0]?.args[0].input.TemplateURL,
    ).toBe(`https://write-now-attachments-prod-1.s3.amazonaws.com/${String(upload?.Key)}`);
    expect(
      mocks.cloudformation.commandCalls(CreateChangeSetCommand)[0]?.args[0].input.Parameters,
    ).toEqual([{ ParameterKey: "AssetKey", UsePreviousValue: true }]);
    const body = JSON.parse(typeof upload?.Body === "string" ? upload.Body : "{}") as {
      Resources: Record<string, { DeletionPolicy?: string }>;
    };
    expect(body.Resources["QrPolicy"]?.DeletionPolicy).toBe("Retain");
    expect(body.Resources["OtherPolicy"]?.DeletionPolicy).toBeUndefined();
    expect(context.confirmed).toContain("Set DeletionPolicy Retain on QrPolicy");
  });

  it("retain-policies refuses a change set that does more, and stops on failures", async () => {
    legacyApi();
    mocks.cloudformation.on(DescribeStacksCommand).resolves({});
    mocks.cloudformation.on(CreateChangeSetCommand).resolves({});
    mocks.cloudformation.on(DeleteChangeSetCommand).resolves({});
    mocks.cloudformation.on(DescribeChangeSetCommand).resolves({
      Status: "CREATE_COMPLETE",
      Changes: [modify("StationeryPolicy"), modify("QrPolicy", "True"), modify("ImportsPolicy")],
    });
    await expect(retainPolicies(fakeContext())).rejects.toThrow(
      "touches more than the three bucket policies",
    );
    expect(mocks.cloudformation.commandCalls(DeleteChangeSetCommand)).toHaveLength(1);
    expect(mocks.cloudformation.commandCalls(ExecuteChangeSetCommand)).toHaveLength(0);
    mocks.cloudformation.on(DescribeChangeSetCommand).resolves({
      Status: "CREATE_COMPLETE",
      Changes: [
        modify("StationeryPolicy"),
        modify("QrPolicy", "Conditional"),
        modify("ImportsPolicy"),
      ],
    });
    await expect(retainPolicies(fakeContext())).rejects.toThrow("touches more");
    mocks.cloudformation.on(DescribeChangeSetCommand).resolves({ Status: "CREATE_COMPLETE" });
    await expect(retainPolicies(fakeContext())).rejects.toThrow("touches more");
    mocks.cloudformation.on(DescribeChangeSetCommand).resolves({
      Status: "CREATE_COMPLETE",
      Changes: [
        modify("StationeryPolicy"),
        modify("QrPolicy"),
        { ResourceChange: { Action: "Modify" } },
      ],
    });
    await expect(retainPolicies(fakeContext())).rejects.toThrow("touches more");
    mocks.cloudformation.on(DescribeChangeSetCommand).resolves({ Status: "FAILED" });
    await expect(retainPolicies(fakeContext())).rejects.toThrow("change set failed: ");
    mocks.cloudformation
      .on(DescribeChangeSetCommand)
      .resolves({ Status: "FAILED", StatusReason: "no changes" });
    await expect(retainPolicies(fakeContext())).rejects.toThrow("change set failed: no changes");
    mocks.cloudformation.on(DescribeChangeSetCommand).resolves({
      Status: "CREATE_COMPLETE",
      Changes: [modify("StationeryPolicy"), modify("QrPolicy"), modify("ImportsPolicy")],
    });
    mocks.cloudformation.on(ExecuteChangeSetCommand).resolves({});
    mocks.cloudformation
      .on(DescribeStacksCommand)
      .resolves({ Stacks: [{ StackStatus: "UPDATE_ROLLBACK_COMPLETE" } as never] });
    await expect(retainPolicies(fakeContext())).rejects.toThrow("rolled back");
    await expect(retainPolicies(fakeContext({ answer: false }))).rejects.toThrow("not confirmed");
  });

  it("retain-policies does nothing when retained, and needs exactly three policies", async () => {
    legacyApi(true);
    expect(await retainPolicies(fakeContext())).toEqual({
      policies: ["StationeryPolicy", "QrPolicy", "ImportsPolicy"],
    });
    expect(mocks.cloudformation.commandCalls(CreateChangeSetCommand)).toHaveLength(0);
    mocks.cloudformation.on(ListStackResourcesCommand).resolves({});
    await expect(retainPolicies(fakeContext())).rejects.toThrow(
      "Expected three legacy bucket policies, found 0",
    );
  });

  it("delete-legacy-api needs retained policies, deletes the stack, and reports a failed deletion", async () => {
    await expect(deleteLegacyApi(fakeContext())).rejects.toThrow("Run retain-policies first");
    const context = fakeContext();
    context.state.record("retain-policies", {});
    mocks.cloudformation.on(DeleteStackCommand).resolves({});
    mocks.cloudformation
      .on(DescribeStacksCommand)
      .resolvesOnce({ Stacks: [{ StackStatus: "UPDATE_COMPLETE" } as never] })
      .resolvesOnce({ Stacks: [{ StackStatus: "DELETE_IN_PROGRESS" } as never] })
      .rejects(missing);
    expect(await deleteLegacyApi(context)).toEqual({ deleted: "WriteNowInfraStack" });
    expect(await deleteLegacyApi(context)).toEqual({ deleted: "WriteNowInfraStack" });
    expect(mocks.cloudformation.commandCalls(DeleteStackCommand)).toHaveLength(1);
    mocks.cloudformation
      .on(DescribeStacksCommand)
      .resolves({ Stacks: [{ StackStatus: "DELETE_FAILED" } as never] });
    await expect(deleteLegacyApi(context)).rejects.toThrow("ended DELETE_FAILED");
    mocks.cloudformation.on(DescribeStacksCommand).rejects(new Error("throttled"));
    await expect(deleteLegacyApi(context)).rejects.toThrow("throttled");
  });

  it("delete-legacy-web retains writenow.social when the first deletion stops on it", async () => {
    mocks.cloudformation.on(DeleteStackCommand).resolves({});
    mocks.cloudformation.on(ListStackResourcesCommand).resolves({
      StackResourceSummaries: [
        { LogicalResourceId: "S3Bucket", PhysicalResourceId: "writenow.social" },
      ] as never,
    });
    mocks.cloudformation
      .on(DescribeStacksCommand)
      .resolvesOnce({ Stacks: [{ StackStatus: "CREATE_COMPLETE" } as never] })
      .resolvesOnce({ Stacks: [{ StackStatus: "DELETE_FAILED" } as never] })
      .rejects(missing);
    expect(await deleteLegacyWeb(fakeContext())).toEqual({ deleted: "WriteNowWebInfra" });
    expect(
      mocks.cloudformation.commandCalls(DeleteStackCommand)[1]?.args[0].input.RetainResources,
    ).toEqual(["S3Bucket"]);
    expect(await deleteLegacyWeb(fakeContext())).toEqual({ deleted: "WriteNowWebInfra" });
    mocks.cloudformation.on(ListStackResourcesCommand).resolves({});
    mocks.cloudformation
      .on(DescribeStacksCommand)
      .resolves({ Stacks: [{ StackStatus: "DELETE_FAILED" } as never] });
    await expect(deleteLegacyWeb(fakeContext())).rejects.toThrow("ended DELETE_FAILED");
  });
});
