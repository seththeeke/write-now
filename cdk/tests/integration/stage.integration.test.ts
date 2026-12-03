import { CloudFormationClient, DescribeStacksCommand } from "@aws-sdk/client-cloudformation";
import { describe, expect, it } from "vitest";

/*
 * Read-only: reads the deployed stage's app stack outputs and checks the site
 * and API answer. STAGE names the stage (Test or Prod); credentials come from
 * the pipeline role or the project profile.
 */
const stage = process.env["STAGE"] === "Prod" ? "Prod" : "Test";

async function outputs(): Promise<Record<string, string>> {
  const client = new CloudFormationClient({ region: process.env["AWS_REGION"] ?? "us-east-1" });
  const result = await client.send(
    new DescribeStacksCommand({ StackName: `WriteNowApp-${stage}` }),
  );
  const entries = (result.Stacks?.[0]?.Outputs ?? []).map((output) => [
    output.OutputKey ?? "",
    output.OutputValue ?? "",
  ]);
  return Object.fromEntries(entries) as Record<string, string>;
}

describe(`WriteNowApp-${stage}`, () => {
  it("serves the web app and its stage config", async () => {
    const { WebUrl } = await outputs();
    expect(WebUrl).toMatch(/^https:\/\//);
    const page = await fetch(`${WebUrl ?? ""}/health`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('<div id="root">');
    const config = (await (await fetch(`${WebUrl ?? ""}/config.json`)).json()) as { stage: string };
    expect(config.stage).toBe(stage.toUpperCase());
  });

  it("answers GET /v1/health on the stage API", async () => {
    const { ApiUrl } = await outputs();
    const reply = await fetch(`${ApiUrl ?? ""}/v1/health`);
    expect(await reply.json()).toEqual({ status: "OK", stage: stage.toUpperCase() });
  });
});
