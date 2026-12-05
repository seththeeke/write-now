import { Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { Topic } from "aws-cdk-lib/aws-sns";
import { CONFIG } from "../../../lib/config";
import { describe, expect, it } from "vitest";
import {
  CDK_CLI_VERSION,
  CHROMIUM_LIBRARIES,
  CONNECTION_PARAMETER,
  DeliveryPipeline,
  SYNTH_COMMANDS,
  verificationStatements,
  verifyCommands,
} from "../../../lib/constructs/DeliveryPipeline";
import { findings } from "../../../lib/nag";
import { PipelineStack } from "../../../lib/stacks/PipelineStack";
import { testApp, WEB_FIXTURE } from "../../testApp";

const stack = new PipelineStack(testApp(), "WriteNowPipeline", {
  stackName: "WriteNowPipeline",
  env: { region: "us-east-1" },
  webDistDir: WEB_FIXTURE,
});
const t = Template.fromStack(stack);

function pipelineStages(): {
  Name: string;
  Actions: { Name: string; Configuration?: Record<string, unknown> }[];
}[] {
  const pipeline = Object.values(t.findResources("AWS::CodePipeline::Pipeline"))[0] as {
    Properties: {
      Stages: {
        Name: string;
        Actions: { Name: string; Configuration?: Record<string, unknown> }[];
      }[];
    };
  };
  return pipeline.Properties.Stages;
}

function buildSpecs(): string[] {
  return Object.values(t.findResources("AWS::CodeBuild::Project")).map((project) =>
    JSON.stringify(
      (project as { Properties: { Source: { BuildSpec?: unknown } } }).Properties.Source.BuildSpec,
    ),
  );
}

describe("PipelineStack", () => {
  it("builds a V2 pipeline named after the project", () => {
    t.hasResourceProperties("AWS::CodePipeline::Pipeline", {
      Name: "WriteNow",
      PipelineType: "V2",
    });
  });

  it("runs Source, Build, UpdatePipeline, assets, Test, then Prod", () => {
    const names = pipelineStages().map((stage) => stage.Name);
    expect(names[0]).toBe("Source");
    expect(names[1]).toBe("Build");
    expect(names[2]).toBe("UpdatePipeline");
    expect(names.indexOf("Test")).toBeGreaterThan(2);
    expect(names.indexOf("Prod")).toBeGreaterThan(names.indexOf("Test"));
  });

  it("sources the configured repository and branch without a push trigger", () => {
    const source = pipelineStages()[0]?.Actions[0]?.Configuration;
    expect(source).toMatchObject({
      FullRepositoryId: "seththeeke/write-now",
      BranchName: "master",
      DetectChanges: false,
    });
    t.hasParameter("*", { Default: CONNECTION_PARAMETER });
    expect(CONNECTION_PARAMETER).toBe("/write-now/github-connection-arn");
  });

  it("lets the source action use the connection under its current service name", () => {
    t.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith([
              "codeconnections:UseConnection",
              "codestar-connections:UseConnection",
            ]),
            Effect: "Allow",
          }),
        ]),
      },
    });
  });

  it("runs every gate and synth with the pinned CDK CLI", () => {
    expect(SYNTH_COMMANDS).toEqual([
      "node scripts/run-packages.mjs ci",
      CHROMIUM_LIBRARIES,
      "(cd web-app && npx playwright install chromium)",
      "npm run lint",
      "npm test",
      "npm run build",
      "npm run test:functional",
      "cd cdk && npx cdk synth --quiet",
    ]);
    expect(buildSpecs().some((spec) => spec.includes("npm run test:functional"))).toBe(true);
    expect(buildSpecs().some((spec) => spec.includes(`aws-cdk@${CDK_CLI_VERSION}`))).toBe(true);
  });

  it("verifies Test with writes and Prod read-only, each against its own outputs", () => {
    const specs = buildSpecs();
    expect(
      specs.some((spec) => spec.includes("STAGE=Test npm run test:integration --prefix cdk")),
    ).toBe(true);
    expect(
      specs.some((spec) => spec.includes("STAGE=Prod npm run test:integration --prefix cdk")),
    ).toBe(true);
    t.hasResourceProperties("AWS::CodeBuild::Project", {
      Environment: Match.objectLike({
        EnvironmentVariables: Match.arrayWith([
          { Name: "INTEGRATION_SCOPE", Type: "PLAINTEXT", Value: "stage" },
        ]),
      }),
    });
    t.hasResourceProperties("AWS::CodeBuild::Project", {
      Environment: Match.objectLike({
        EnvironmentVariables: Match.arrayWith([
          { Name: "INTEGRATION_SCOPE", Type: "PLAINTEXT", Value: "readonly" },
        ]),
      }),
    });
    expect(verifyCommands("Test")).toContain(
      'SMOKE_BASE_URL="$WEB_URL" npm run test:integration --prefix web-app',
    );
    t.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "cloudformation:DescribeStacks",
            Resource: {
              "Fn::Join": [
                "",
                Match.arrayWith([Match.stringLikeRegexp(":stack/WriteNowApp-Test/\\*")]),
              ],
            },
          }),
        ]),
      },
    });
  });

  it("lets verification read each stage's stateful resources by name, writing only its Test users", () => {
    const statements = verificationStatements(new Stack(), "WriteNowApp-Test", {
      stage: "Test",
      createsUsers: true,
      stackName: "WriteNowStateful-Test",
      tables: ["WriteNow-Library-Test"],
      buckets: ["write-now-attachments-test-1"],
    }).map((statement) => statement.toJSON() as { Action: string; Resource: unknown });
    expect(statements.map((statement) => statement.Action)).toEqual([
      "cloudformation:DescribeStacks",
      "cloudformation:DescribeStackResources",
      "dynamodb:DescribeTable",
      "cloudwatch:DescribeAlarms",
      [
        "cognito-idp:AdminCreateUser",
        "cognito-idp:AdminSetUserPassword",
        "cognito-idp:AdminInitiateAuth",
        "cognito-idp:AdminDeleteUser",
      ],
      "dynamodb:UpdateItem",
      "dynamodb:Query",
      "dynamodb:GetItem",
      "s3:ListBucket",
    ]);
    expect(JSON.stringify(statements[5]?.Resource)).toContain(":table/WriteNow-Account-Test");
    expect(JSON.stringify(statements[6]?.Resource)).toContain(
      ":table/WriteNow-Account-Test/index/AuthReferenceIndex",
    );
    expect(JSON.stringify(statements[7]?.Resource)).toContain(":table/WriteNow-Library-Test");
    const policies = JSON.stringify(t.toJSON());
    for (const name of [
      ":stack/WriteNowStateful-Test/*",
      ":stack/WriteNowStateful-Prod/*",
      ":table/WriteNow-Library-Test",
      ":table/WriteNow-Document-Test",
      ":table/WriteNow-Library-Prod",
      ":alarm:WriteNow-*-Test",
      "cognito-idp:AdminCreateUser",
      "ITEST_CLIENT_ID",
      "USER_POOL_ID",
    ]) {
      expect(policies).toContain(name);
    }
  });

  it("runs daily at 10:00 UTC on a schedule", () => {
    t.hasResourceProperties("AWS::Scheduler::Schedule", {
      Name: "WriteNow-DailyPipelineRun",
      ScheduleExpression: "cron(0 10 * * ? *)",
      Target: Match.objectLike({ Arn: Match.anyValue() }),
    });
  });

  it("notifies the alert topic on failure and holds the 25 dollar budget", () => {
    t.hasResourceProperties("AWS::CodeStarNotifications::NotificationRule", {
      Name: "WriteNow-PipelineFailed",
      EventTypeIds: ["codepipeline-pipeline-pipeline-execution-failed"],
    });
    t.hasResourceProperties("AWS::SNS::Subscription", { Endpoint: "seththeeke@gmail.com" });
    t.hasResourceProperties("AWS::Budgets::Budget", {
      Budget: Match.objectLike({
        BudgetName: "WriteNow-Monthly",
        BudgetLimit: { Amount: 25, Unit: "USD" },
      }),
    });
  });

  it("deploys both stages with their stacks", () => {
    expect(stack.delivery.stages.map((stage) => stage.stageName)).toEqual(["Test", "Prod"]);
    expect(stack.delivery.stages.map((stage) => stage.app.stackName)).toEqual([
      "WriteNowApp-Test",
      "WriteNowApp-Prod",
    ]);
  });

  it("has no unacknowledged cdk-nag findings", () => {
    expect(findings(stack)).toEqual([]);
  });

  it("refuses to build without a configured repository", () => {
    const other = new Stack(testApp(), "Other", { env: { region: "us-east-1" } });
    expect(
      () =>
        new DeliveryPipeline(other, "Delivery", {
          pipelineName: "X",
          alerts: new Topic(other, "Topic"),
          webDistDir: WEB_FIXTURE,
          config: { ...CONFIG, github: { repository: null, branch: "master" } },
        }),
    ).toThrow("blueprint.config.json github.repository is required.");
  });
});
