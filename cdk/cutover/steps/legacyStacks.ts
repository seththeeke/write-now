import {
  CreateChangeSetCommand,
  DeleteChangeSetCommand,
  DescribeChangeSetCommand,
  DescribeStacksCommand,
  ExecuteChangeSetCommand,
  type Change,
} from "@aws-sdk/client-cloudformation";
import { CreateInvalidationCommand } from "@aws-sdk/client-cloudfront";
import { CopyObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { confirmOrStop, waitFor, type CutoverContext, type StepResult } from "../context";
import {
  LEGACY_API_STACK,
  LEGACY_BUCKET_NAMES,
  LEGACY_WEB_BUCKET,
  LEGACY_WEB_STACK,
} from "../legacy";
import { attachmentsBucket, deleteStack, stackResources, stackStatus, template } from "./stacks";

const exists = async (context: CutoverContext, key: string): Promise<boolean> => {
  try {
    await context.clients.s3.send(new HeadObjectCommand({ Bucket: LEGACY_WEB_BUCKET, Key: key }));
    return true;
  } catch {
    return false;
  }
};

/** Step 4: keeps the legacy home page as `index.legacy.html`, serves the maintenance page, and invalidates the legacy distribution. */
export async function maintenance(context: CutoverContext): Promise<StepResult> {
  const page = context.readFile("cdk/cutover/maintenance.html");
  if (page === undefined) throw new Error("cdk/cutover/maintenance.html is missing.");
  const distribution = (await stackResources(context, LEGACY_WEB_STACK)).find(
    (resource) => resource.ResourceType === "AWS::CloudFront::Distribution",
  )?.PhysicalResourceId;
  if (distribution === undefined) throw new Error(`${LEGACY_WEB_STACK} has no distribution.`);
  await confirmOrStop(context, "maintenance", [
    `Copy s3://${LEGACY_WEB_BUCKET}/index.html to index.legacy.html (once)`,
    `Replace s3://${LEGACY_WEB_BUCKET}/index.html with the maintenance page`,
    `Invalidate /* on distribution ${distribution}`,
  ]);
  if (!(await exists(context, "index.legacy.html"))) {
    await context.clients.s3.send(
      new CopyObjectCommand({
        Bucket: LEGACY_WEB_BUCKET,
        Key: "index.legacy.html",
        CopySource: `${LEGACY_WEB_BUCKET}/index.html`,
      }),
    );
  }
  await context.clients.s3.send(
    new PutObjectCommand({
      Bucket: LEGACY_WEB_BUCKET,
      Key: "index.html",
      Body: page,
      ContentType: "text/html",
      CacheControl: "no-cache",
    }),
  );
  await context.clients.cloudfront.send(
    new CreateInvalidationCommand({
      DistributionId: distribution,
      InvalidationBatch: {
        CallerReference: `cutover-${context.now().toISOString()}`,
        Paths: { Quantity: 1, Items: ["/*"] },
      },
    }),
  );
  return { distribution };
}

/** A change that sets only the deletion policy of one of the expected resources, without replacement. */
const isPolicyOnly = (change: Change, expected: ReadonlySet<string>): boolean => {
  const resource = change.ResourceChange;
  return (
    resource?.Action === "Modify" &&
    expected.has(resource.LogicalResourceId ?? "") &&
    resource.Replacement !== "True" &&
    resource.Replacement !== "Conditional"
  );
};

/** Step 6: `DeletionPolicy: Retain` on the legacy stack's three bucket policies, refusing any change set that does more. */
export async function retainPolicies(context: CutoverContext): Promise<StepResult> {
  const deployed = await template(context, LEGACY_API_STACK);
  const resources = await stackResources(context, LEGACY_API_STACK);
  const bucketIds = new Set(
    resources
      .filter((resource) => LEGACY_BUCKET_NAMES.includes(resource.PhysicalResourceId ?? ""))
      .map((resource) => resource.LogicalResourceId ?? ""),
  );
  const policyIds = Object.entries(deployed.Resources)
    .filter(([, resource]) => resource.Type === "AWS::S3::BucketPolicy")
    .filter(([, resource]) =>
      bucketIds.has(String((resource.Properties?.["Bucket"] as { Ref?: string } | undefined)?.Ref)),
    )
    .map(([id]) => id);
  if (policyIds.length !== 3)
    throw new Error(`Expected three legacy bucket policies, found ${String(policyIds.length)}.`);
  const pending = policyIds.filter((id) => deployed.Resources[id]?.DeletionPolicy !== "Retain");
  if (pending.length === 0) return { policies: policyIds };
  for (const [id, resource] of Object.entries(deployed.Resources)) {
    if (pending.includes(id)) resource.DeletionPolicy = "Retain";
  }
  const name = `cutover-retain-${String(context.now().getTime())}`;
  /* The legacy template is past the 51,200 byte inline limit, so it travels through S3. */
  const bucket = await attachmentsBucket(context);
  const key = `cutover/${name}.json`;
  await context.clients.s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: JSON.stringify(deployed),
      ContentType: "application/json",
    }),
  );
  /* The legacy stack takes asset parameters; each keeps the value it was deployed with. */
  const stacks = await context.clients.cloudformation.send(
    new DescribeStacksCommand({ StackName: LEGACY_API_STACK }),
  );
  const parameters = (stacks.Stacks?.[0]?.Parameters ?? []).map((parameter) => ({
    ParameterKey: parameter.ParameterKey,
    UsePreviousValue: true,
  }));
  await context.clients.cloudformation.send(
    new CreateChangeSetCommand({
      StackName: LEGACY_API_STACK,
      ChangeSetName: name,
      TemplateURL: `https://${bucket}.s3.amazonaws.com/${key}`,
      Parameters: parameters,
      Capabilities: ["CAPABILITY_IAM", "CAPABILITY_NAMED_IAM", "CAPABILITY_AUTO_EXPAND"],
    }),
  );
  let changes: Change[] = [];
  await waitFor(
    context,
    "the change set",
    async () => {
      const described = await context.clients.cloudformation.send(
        new DescribeChangeSetCommand({ StackName: LEGACY_API_STACK, ChangeSetName: name }),
      );
      changes = described.Changes ?? [];
      if (described.Status === "FAILED")
        throw new Error(`The change set failed: ${described.StatusReason ?? ""}`);
      return described.Status === "CREATE_COMPLETE";
    },
    60,
    5_000,
  );
  const expected = new Set(pending);
  if (
    changes.length !== pending.length ||
    !changes.every((change) => isPolicyOnly(change, expected))
  ) {
    await context.clients.cloudformation.send(
      new DeleteChangeSetCommand({ StackName: LEGACY_API_STACK, ChangeSetName: name }),
    );
    throw new Error(
      "The change set touches more than the three bucket policies; it was deleted unexecuted.",
    );
  }
  await confirmOrStop(
    context,
    "retain-policies",
    pending.map((id) => `Set DeletionPolicy Retain on ${id}`),
  );
  await context.clients.cloudformation.send(
    new ExecuteChangeSetCommand({ StackName: LEGACY_API_STACK, ChangeSetName: name }),
  );
  await waitFor(context, `${LEGACY_API_STACK} to update`, async () => {
    const status = (await stackStatus(context, LEGACY_API_STACK)) ?? "";
    if (status.includes("ROLLBACK")) throw new Error(`${LEGACY_API_STACK} rolled back: ${status}`);
    return status === "UPDATE_COMPLETE";
  });
  return { policies: policyIds };
}

/** Step 7: deletes the legacy API stack; its tables, buckets and bucket policies are retained. */
export async function deleteLegacyApi(context: CutoverContext): Promise<StepResult> {
  if (context.state.completed("retain-policies") === undefined)
    throw new Error("Run retain-policies first.");
  if ((await stackStatus(context, LEGACY_API_STACK)) === undefined)
    return { deleted: LEGACY_API_STACK };
  await confirmOrStop(context, "delete-legacy-api", [
    `Delete stack ${LEGACY_API_STACK}; retained resources stay`,
  ]);
  const status = await deleteStack(context, LEGACY_API_STACK);
  if (status !== "DELETE_COMPLETE") throw new Error(`${LEGACY_API_STACK} ended ${status}.`);
  return { deleted: LEGACY_API_STACK };
}

/** Step 10: deletes the legacy web stack, retaining bucket `writenow.social` when the first attempt stops on it. */
export async function deleteLegacyWeb(context: CutoverContext): Promise<StepResult> {
  if ((await stackStatus(context, LEGACY_WEB_STACK)) === undefined)
    return { deleted: LEGACY_WEB_STACK };
  await confirmOrStop(context, "delete-legacy-web", [
    `Delete stack ${LEGACY_WEB_STACK}, retaining bucket ${LEGACY_WEB_BUCKET} untouched`,
  ]);
  let status = await deleteStack(context, LEGACY_WEB_STACK);
  if (status === "DELETE_FAILED") {
    const bucket = (await stackResources(context, LEGACY_WEB_STACK)).find(
      (resource) => resource.PhysicalResourceId === LEGACY_WEB_BUCKET,
    )?.LogicalResourceId;
    status = await deleteStack(context, LEGACY_WEB_STACK, bucket === undefined ? [] : [bucket]);
  }
  if (status !== "DELETE_COMPLETE") throw new Error(`${LEGACY_WEB_STACK} ended ${status}.`);
  return { deleted: LEGACY_WEB_STACK };
}
