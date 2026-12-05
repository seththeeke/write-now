import { ListStackResourcesCommand } from "@aws-sdk/client-cloudformation";
import { StartPipelineExecutionCommand } from "@aws-sdk/client-codepipeline";
import { ListUserPoolsCommand } from "@aws-sdk/client-cognito-identity-provider";
import { ScanCommand } from "@aws-sdk/client-dynamodb";
import { InvokeCommand } from "@aws-sdk/client-lambda";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { beforeEach, describe, expect, it } from "vitest";
import {
  cutoverFlag,
  domain,
  importLegacy,
  migrateUsers,
  notifyUsers,
  verify,
} from "../../../cutover/steps/release";
import { fakeContext, mocks, resetMocks } from "./support";

const MAPPING = {
  "cdk/cutover/import-mapping.json": JSON.stringify({
    A: { TableName: "AccountTable" },
    B: { BucketName: "stationary-bucket" },
  }),
};
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)) as never;

describe("release steps", () => {
  beforeEach(resetMocks);

  it("import runs the resource import with the mapping and the project profile, once", async () => {
    mocks.cloudformation
      .on(ListStackResourcesCommand)
      .resolvesOnce({ StackResourceSummaries: [] })
      .resolves({
        StackResourceSummaries: [
          { PhysicalResourceId: "AccountTable" },
          { PhysicalResourceId: "stationary-bucket" },
        ] as never,
      });
    const context = fakeContext({ files: MAPPING });
    expect(await importLegacy(context)).toEqual({
      imported: ["AccountTable", "stationary-bucket"],
    });
    const [command, args, options] = context.run.mock.calls[0] ?? [];
    expect(command).toBe("npx");
    expect(args).toEqual(
      expect.arrayContaining([
        "import",
        "WriteNowPipeline/Delivery/Prod/Stateful",
        "importLegacy=true",
        "--profile",
        "writenow",
      ]),
    );
    expect(options).toEqual({ cwd: "cdk" });
    await importLegacy(context);
    expect(context.run).toHaveBeenCalledTimes(1);
  });

  it("cutover-flag commits the flag, pushes, and follows the pipeline", async () => {
    mocks.codepipeline.on(StartPipelineExecutionCommand).resolves({ pipelineExecutionId: "run-1" });
    const context = fakeContext({
      files: { "cdk/lib/cutover.ts": "export const PROD_CUTOVER_COMPLETE = false;\n" },
    });
    expect(await cutoverFlag(context)).toEqual({ flag: true });
    expect(context.files.get("cdk/lib/cutover.ts")).toContain("PROD_CUTOVER_COMPLETE = true");
    expect(context.run.mock.calls.map((call) => [call[0], call[1][0]])).toEqual([
      ["git", "add"],
      ["git", "commit"],
      ["git", "push"],
      ["node", "scripts/watch-pipeline.mjs"],
    ]);
    expect(context.run.mock.calls[3]?.[1]).toEqual([
      "scripts/watch-pipeline.mjs",
      "--until",
      "Prod",
      "--execution",
      "run-1",
    ]);
    const again = fakeContext({
      files: { "cdk/lib/cutover.ts": "export const PROD_CUTOVER_COMPLETE = true;\n" },
    });
    await cutoverFlag(again);
    expect(again.run).toHaveBeenCalledTimes(1);
    await expect(cutoverFlag(fakeContext())).rejects.toThrow("has no cutover flag");
    mocks.codepipeline.on(StartPipelineExecutionCommand).resolves({});
    await expect(cutoverFlag(again)).rejects.toThrow("did not start");
  });

  it("domain deploys only when the names do not answer, then waits for them", async () => {
    mocks.codepipeline.on(StartPipelineExecutionCommand).resolves({ pipelineExecutionId: "run-1" });
    const ready = fakeContext();
    expect(await domain(ready)).toEqual({
      site: "https://writenow.social",
      api: "https://api.writenow.social",
    });
    expect(ready.run).not.toHaveBeenCalled();
    const context = fakeContext();
    context.fetch.mockResolvedValueOnce({ status: 404 });
    await domain(context);
    expect(context.run).toHaveBeenCalledTimes(1);
    expect(mocks.codepipeline.commandCalls(StartPipelineExecutionCommand)).toHaveLength(1);
    const unresolved = fakeContext();
    unresolved.fetch.mockRejectedValueOnce(new Error("fetch failed"));
    await domain(unresolved);
    expect(unresolved.run).toHaveBeenCalledTimes(1);
  });

  it("migrate-users finds the legacy pool across pages and prints account ids only", async () => {
    mocks.cognito
      .on(ListUserPoolsCommand)
      .resolvesOnce({ UserPools: [{ Name: "Other", Id: "p0" }], NextToken: "n" })
      .resolves({ UserPools: [{ Name: "WriteNowPrototypeUserPool", Id: "p1" }] });
    mocks.lambda
      .on(InvokeCommand)
      .resolves({ Payload: encode({ linked: ["a1"], notified: [], skipped: 2 }) });
    const context = fakeContext();
    expect(await migrateUsers(context)).toEqual({ linked: ["a1"], notified: [], skipped: 2 });
    expect(
      JSON.parse(mocks.lambda.commandCalls(InvokeCommand)[0]?.args[0].input.Payload as string),
    ).toEqual({ legacyUserPoolId: "p1", notify: false });
    expect(context.lines).toEqual(["linked a1", "1 linked, 0 notified, 2 skipped"]);
    mocks.lambda
      .on(InvokeCommand)
      .resolves({ Payload: encode({ linked: [], notified: ["a1"], skipped: 3 }) });
    const later = fakeContext();
    await notifyUsers(later);
    expect(
      JSON.parse(mocks.lambda.commandCalls(InvokeCommand)[1]?.args[0].input.Payload as string),
    ).toEqual({ legacyUserPoolId: "p1", notify: true });
    expect(later.lines).toEqual(["notified a1", "0 linked, 1 notified, 3 skipped"]);
    mocks.lambda
      .on(InvokeCommand)
      .resolves({ FunctionError: "Unhandled", Payload: encode({ errorMessage: "boom" }) });
    await expect(migrateUsers(fakeContext())).rejects.toThrow("The migration failed");
    mocks.lambda.on(InvokeCommand).resolves({ FunctionError: "Unhandled" });
    await expect(migrateUsers(fakeContext())).rejects.toThrow("The migration failed");
    mocks.cognito.on(ListUserPoolsCommand).resolves({});
    await expect(migrateUsers(fakeContext())).rejects.toThrow(
      "WriteNowPrototypeUserPool was not found",
    );
  });

  it("verify runs the read-only suite and loads legacy letters and QR images", async () => {
    mocks.dynamodb.on(ScanCommand).resolves({ Items: [{ id: { S: "l1" } }, {}] });
    mocks.s3.on(ListObjectsV2Command).resolves({ Contents: [{ Key: "qr1.png" }, {}] });
    const context = fakeContext();
    expect(await verify(context)).toEqual({ checked: 6 });
    expect(context.run.mock.calls[0]?.[2]).toEqual({
      env: { API_URL: "https://api.writenow.social", INTEGRATION_SCOPE: "readonly" },
    });
    expect(context.fetch).toHaveBeenCalledWith("https://writenow.social/view/l1");
    expect(context.fetch).toHaveBeenCalledWith(
      "https://write-now-qr-code-bucket.s3.amazonaws.com/qr1.png",
    );
    const failing = fakeContext();
    failing.fetch.mockResolvedValue({ status: 404 });
    mocks.dynamodb.on(ScanCommand).resolves({});
    mocks.s3.on(ListObjectsV2Command).resolves({ Contents: [{ Key: "q" }] });
    await expect(verify(failing)).rejects.toThrow("did not answer 200");
  });
});
