import type { App } from "aws-cdk-lib";
import { CONFIG } from "./config";
import { applyNag } from "./nag";
import { WEB_DIST_DIR } from "./paths";
import { PipelineStack } from "./stacks/PipelineStack";

/** The web build to publish: context `writenow:webDistDir` when set (tests), else web-app/dist. */
export function webDistDirFor(app: App): string {
  return (app.node.tryGetContext("writenow:webDistDir") as string | undefined) ?? WEB_DIST_DIR;
}

/**
 * The CDK app: the pipeline stack, which holds the Test and Prod stages it
 * deploys, with cdk-nag on everything. No account is set, so synth never needs
 * AWS credentials.
 */
export function buildApp(app: App): PipelineStack {
  const pipeline = new PipelineStack(app, `${CONFIG.projectName}Pipeline`, {
    stackName: `${CONFIG.projectName}Pipeline`,
    env: { region: CONFIG.aws.region },
    tags: { Project: CONFIG.projectName },
    webDistDir: webDistDirFor(app),
  });
  applyNag(app);
  return pipeline;
}
