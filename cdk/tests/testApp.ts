import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { App, Stack } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import type { domainNames } from "../lib/config";

/** A stand-in web build so tests never need web-app/dist. */
export const WEB_FIXTURE = fileURLToPath(new URL("./fixtures/web-dist/", import.meta.url));

/** One stationery image, so tests never hash the whole stationery set. */
export const STATIONERY_FIXTURE = fileURLToPath(new URL("./fixtures/stationery/", import.meta.url));

/** The feature flags from cdk.json, so tests synthesize exactly as the CLI does. */
const CDK_JSON = JSON.parse(
  readFileSync(fileURLToPath(new URL("../cdk.json", import.meta.url)), "utf8"),
) as { context: Record<string, unknown> };

/** Context that skips Lambda bundling, so unit tests need no esbuild run. */
export const UNIT_CONTEXT: Record<string, unknown> = {
  ...CDK_JSON.context,
  "aws:cdk:bundling-stacks": [],
};

export function testApp(context: Record<string, unknown> = UNIT_CONTEXT): App {
  return new App({ context });
}

/** A stack in us-east-1 for construct tests. */
export function testStack(app: App = testApp()): Stack {
  return new Stack(app, "TestStack", { env: { region: "us-east-1" } });
}

export const template = (stack: Stack): Template => Template.fromStack(stack);

export const TEST_DOMAIN: NonNullable<ReturnType<typeof domainNames>> = {
  site: "test.writenow.social",
  api: "api.test.writenow.social",
  hostedZoneId: "Z0000000000TEST",
  zoneName: "writenow.social",
};
