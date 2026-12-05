import { StartPipelineExecutionCommand } from "@aws-sdk/client-codepipeline";
import { ListUserPoolsCommand } from "@aws-sdk/client-cognito-identity-provider";
import { ScanCommand } from "@aws-sdk/client-dynamodb";
import { InvokeCommand } from "@aws-sdk/client-lambda";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { confirmOrStop, waitFor, type CutoverContext, type StepResult } from "../context";
import {
  API,
  LEGACY_USER_POOL,
  MIGRATE_USERS_FUNCTION,
  PIPELINE,
  SITE,
  STATEFUL_STACK,
} from "../legacy";
import { stackResources } from "./stacks";

const MAPPING = "cdk/cutover/import-mapping.json";
const FLAG = "cdk/lib/cutover.ts";

/** Step 8: imports the legacy tables and buckets into the Prod stateful stack with the committed mapping. */
export async function importLegacy(context: CutoverContext): Promise<StepResult> {
  const mapping = JSON.parse(context.readFile(MAPPING) ?? "{}") as Record<
    string,
    Record<string, string>
  >;
  const names = Object.values(mapping).flatMap((identifier) => Object.values(identifier));
  const owned = new Set(
    (await stackResources(context, STATEFUL_STACK)).map((resource) => resource.PhysicalResourceId),
  );
  if (names.length > 0 && names.every((name) => owned.has(name))) return { imported: names };
  await confirmOrStop(
    context,
    "import",
    names.map((name) => `Import ${name} into ${STATEFUL_STACK}`),
  );
  await context.run(
    "npx",
    [
      "cdk",
      "import",
      `${PIPELINE}Pipeline/Delivery/Prod/Stateful`,
      "--context",
      "importLegacy=true",
      "--resource-mapping",
      "cutover/import-mapping.json",
      "--profile",
      context.profile,
    ],
    { cwd: "cdk" },
  );
  return { imported: names };
}

/* Follows the run it starts by its id, so an earlier finished run never stands in for it. */
async function followPipeline(context: CutoverContext): Promise<void> {
  const started = await context.clients.codepipeline.send(
    new StartPipelineExecutionCommand({ name: PIPELINE }),
  );
  const id = started.pipelineExecutionId;
  if (id === undefined) throw new Error(`Pipeline ${PIPELINE} did not start.`);
  await context.run("node", ["scripts/watch-pipeline.mjs", "--until", "Prod", "--execution", id]);
}

/** Step 9: commits `PROD_CUTOVER_COMPLETE = true`, pushes, starts the pipeline and follows it through Prod. */
export async function cutoverFlag(context: CutoverContext): Promise<StepResult> {
  const source = context.readFile(FLAG) ?? "";
  if (!source.includes("PROD_CUTOVER_COMPLETE = true")) {
    if (!source.includes("PROD_CUTOVER_COMPLETE = false"))
      throw new Error(`${FLAG} has no cutover flag.`);
    await confirmOrStop(context, "cutover-flag", [
      `Set PROD_CUTOVER_COMPLETE = true in ${FLAG}, commit and push`,
      `Start pipeline ${PIPELINE} and follow it through Prod`,
    ]);
    context.writeFile(
      FLAG,
      source.replace("PROD_CUTOVER_COMPLETE = false", "PROD_CUTOVER_COMPLETE = true"),
    );
    await context.run("git", ["add", FLAG]);
    await context.run("git", ["commit", "-m", "[feat] - INF-7: Mark the Prod cutover complete"]);
    await context.run("git", ["push"]);
  }
  await followPipeline(context);
  return { flag: true };
}

/** Step 11: re-runs the Prod deploy and waits until the site and the API answer on the domain. */
export async function domain(context: CutoverContext): Promise<StepResult> {
  /* A name with no record yet fails to resolve, which counts as not answering. */
  const answers = async (): Promise<boolean> => {
    try {
      return (
        (await context.fetch(`${SITE}/`)).status === 200 &&
        (await context.fetch(`${API}/v1/health`)).status === 200
      );
    } catch {
      return false;
    }
  };
  if (!(await answers())) {
    await confirmOrStop(context, "domain", [
      `Start pipeline ${PIPELINE} to attach ${SITE} and ${API}`,
    ]);
    await followPipeline(context);
    await waitFor(context, "the domain to answer", answers, 90, 20_000);
  }
  return { site: SITE, api: API };
}

/** Invokes the migration job for the legacy pool, with or without the "new home" email. */
async function invokeMigration(
  context: CutoverContext,
  step: string,
  notify: boolean,
): Promise<StepResult> {
  let poolId: string | undefined;
  let token: string | undefined;
  do {
    const page = await context.clients.cognito.send(
      new ListUserPoolsCommand({
        MaxResults: 60,
        ...(token === undefined ? {} : { NextToken: token }),
      }),
    );
    poolId ??= page.UserPools?.find((pool) => pool.Name === LEGACY_USER_POOL)?.Id;
    token = page.NextToken;
  } while (token !== undefined && poolId === undefined);
  if (poolId === undefined) throw new Error(`${LEGACY_USER_POOL} was not found.`);
  await confirmOrStop(context, step, [
    notify
      ? `Invoke ${MIGRATE_USERS_FUNCTION} to email "WriteNow has a new home" to every migrated user not yet told`
      : `Invoke ${MIGRATE_USERS_FUNCTION} for the legacy pool, sending no email`,
  ]);
  const result = await context.clients.lambda.send(
    new InvokeCommand({
      FunctionName: MIGRATE_USERS_FUNCTION,
      Payload: JSON.stringify({ legacyUserPoolId: poolId, notify }),
    }),
  );
  const payload = new TextDecoder().decode(result.Payload ?? new Uint8Array());
  if (result.FunctionError !== undefined) throw new Error(`The migration failed: ${payload}`);
  const report = JSON.parse(payload) as { linked: string[]; notified: string[]; skipped: number };
  for (const accountId of report.linked) context.log(`linked ${accountId}`);
  for (const accountId of report.notified) context.log(`notified ${accountId}`);
  context.log(
    `${String(report.linked.length)} linked, ${String(report.notified.length)} notified, ${String(report.skipped)} skipped`,
  );
  return report;
}

/**
 * Step 12: creates every verified legacy user in the stage pool and links their
 * account, silently; users who arrive early choose a password with "Forgot password".
 */
export const migrateUsers = (context: CutoverContext): Promise<StepResult> =>
  invokeMigration(context, "migrate-users", false);

/** Step 14, when the owner chooses: the "new home" email to every migrated user, once each. */
export const notifyUsers = (context: CutoverContext): Promise<StepResult> =>
  invokeMigration(context, "notify-users", true);

/** Step 13: the read-only integration suite against Prod, five legacy letter URLs and two legacy QR images. */
export async function verify(context: CutoverContext): Promise<StepResult> {
  await context.run("npm", ["run", "test:integration", "--prefix", "backend"], {
    env: { API_URL: API, INTEGRATION_SCOPE: "readonly" },
  });
  const letters = await context.clients.dynamodb.send(
    new ScanCommand({ TableName: "DocumentTable", Limit: 5 }),
  );
  const urls = (letters.Items ?? []).flatMap((item) => {
    const id = item["id"]?.S ?? "";
    return [`${SITE}/view/${id}`, `${SITE}/letters/${id}`];
  });
  const qr = await context.clients.s3.send(
    new ListObjectsV2Command({ Bucket: "write-now-qr-code-bucket", MaxKeys: 2 }),
  );
  urls.push(
    ...(qr.Contents ?? []).map(
      (object) => `https://write-now-qr-code-bucket.s3.amazonaws.com/${object.Key ?? ""}`,
    ),
  );
  const failed: string[] = [];
  for (const url of urls) if ((await context.fetch(url)).status !== 200) failed.push(url);
  if (failed.length > 0) throw new Error(`These did not answer 200:\n${failed.join("\n")}`);
  return { checked: urls.length };
}
