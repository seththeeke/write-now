import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { findings } from "../../../lib/nag";
import { AppStack } from "../../../lib/stacks/AppStack";
import { StatefulStack } from "../../../lib/stacks/StatefulStack";
import { STATIONERY_FIXTURE, template, TEST_DOMAIN, testApp, WEB_FIXTURE } from "../../testApp";

function appStack(stage: "Test" | "Prod", domain?: typeof TEST_DOMAIN | null) {
  const app = testApp();
  const env = { region: "us-east-1" };
  const stateful = new StatefulStack(app, "Stateful", { stage, env });
  const stack = new AppStack(app, "App", {
    stage,
    env,
    stateful,
    webDistDir: WEB_FIXTURE,
    stationeryDir: STATIONERY_FIXTURE,
    ...(domain === undefined ? {} : { domain }),
  });
  return { stack, stateful };
}

describe("AppStack", () => {
  it("in Test attaches test.writenow.social and api.test.writenow.social from the config", () => {
    const { stack } = appStack("Test");
    const t = template(stack);
    t.hasResourceProperties("AWS::ApiGatewayV2::DomainName", {
      DomainName: "api.test.writenow.social",
    });
    t.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({ Aliases: ["test.writenow.social"] }),
    });
    t.hasResourceProperties("AWS::ApiGatewayV2::Api", {
      CorsConfiguration: Match.objectLike({ AllowOrigins: ["https://test.writenow.social"] }),
    });
    t.hasOutput("ApiUrl", { Value: "https://api.test.writenow.social" });
    t.hasOutput("WebUrl", { Value: "https://test.writenow.social" });
    expect(stack.apiUrl).toBe("https://api.test.writenow.social");
  });

  it("in Prod before the cutover uses the default URLs and touches no domain record", () => {
    const { stack } = appStack("Prod", null);
    const t = template(stack);
    t.resourceCountIs("AWS::Route53::RecordSet", 0);
    t.resourceCountIs("AWS::CertificateManager::Certificate", 0);
    t.resourceCountIs("AWS::ApiGatewayV2::DomainName", 0);
    t.hasResourceProperties("AWS::ApiGatewayV2::Api", {
      CorsConfiguration: Match.objectLike({ AllowOrigins: ["*"] }),
    });
    t.hasOutput("WebUrl", { Value: Match.anyValue() });
  });

  it("in Prod after the cutover attaches writenow.social", () => {
    const { stack } = appStack("Prod", {
      site: "writenow.social",
      api: "api.writenow.social",
      hostedZoneId: "Z0000000000PROD",
      zoneName: "writenow.social",
    });
    const t = template(stack);
    t.hasResourceProperties("AWS::Route53::RecordSet", { Name: "writenow.social.", Type: "A" });
    t.hasResourceProperties("AWS::ApiGatewayV2::DomainName", { DomainName: "api.writenow.social" });
  });

  it("serves GET /v1/health from the health bundle and writes the stage config", () => {
    const t = template(appStack("Test", TEST_DOMAIN).stack);
    t.hasResourceProperties("AWS::ApiGatewayV2::Route", { RouteKey: "GET /v1/health" });
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Health-Test",
      Environment: { Variables: Match.objectLike({ STAGE: "TEST" }) },
    });
  });

  it("in Test serves stationery and QR images through CloudFront and uploads the stationery", () => {
    const t = template(appStack("Test").stack);
    const behaviors = Object.values(t.findResources("AWS::CloudFront::Distribution")).flatMap(
      (d) =>
        (d as { Properties: { DistributionConfig: { CacheBehaviors: { PathPattern: string }[] } } })
          .Properties.DistributionConfig.CacheBehaviors,
    );
    expect(behaviors.map((b) => b.PathPattern)).toEqual(["/stationery/*", "/media/qr/*"]);
    t.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        Origins: Match.arrayWith([
          Match.objectLike({ OriginPath: "/stationary" }),
          Match.objectLike({ OriginPath: "/public" }),
        ]),
      }),
    });
    t.hasResourceProperties("Custom::CDKBucketDeployment", {
      DestinationBucketKeyPrefix: "stationary/",
      Prune: false,
      RetainOnDelete: true,
    });
  });

  it("in Prod serves QR images only until the legacy stationery bucket is imported", () => {
    const t = template(appStack("Prod").stack);
    const behaviors = JSON.stringify(t.findResources("AWS::CloudFront::Distribution"));
    expect(behaviors).toContain("/media/qr/*");
    expect(behaviors).not.toContain("/stationery/*");
    expect(JSON.stringify(t.findResources("Custom::CDKBucketDeployment"))).not.toContain(
      "stationary/",
    );
  });

  it("forwards support mail in Prod only, to the config's alert address", () => {
    const functions = (stage: "Test" | "Prod") =>
      JSON.stringify(template(appStack(stage).stack).findResources("AWS::Lambda::Function"));
    expect(functions("Prod")).toContain("WriteNow-SupportMail-Prod");
    expect(functions("Prod")).toContain('"SUPPORT_FORWARD_TO":"seththeeke@gmail.com"');
    expect(functions("Test")).not.toContain("SupportMail");
    template(appStack("Prod").stack).hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "lambda",
      TopicArn: Match.objectLike({
        "Fn::Join": Match.arrayWith([Match.arrayWith([":SupportEmailForwardingTopic"])]),
      }),
    });
  });

  it("alarms on every table's throttles, and on SES bounces in Prod only", () => {
    const names = (stage: "Test" | "Prod"): string[] =>
      Object.values(template(appStack(stage).stack).findResources("AWS::CloudWatch::Alarm")).map(
        (alarm) => (alarm as { Properties: { AlarmName: string } }).Properties.AlarmName,
      );
    expect(names("Test")).toEqual(
      expect.arrayContaining([
        "WriteNow-Api5xx-Test",
        "WriteNow-HealthErrors-Test",
        "WriteNow-HealthDuration-Test",
        "WriteNow-LibraryThrottles-Test",
        "WriteNow-AccountThrottles-Test",
        "WriteNow-DocumentThrottles-Test",
        "WriteNow-StationeryThrottles-Test",
        "WriteNow-ScheduledShareThrottles-Test",
      ]),
    );
    expect(names("Test")).not.toContain("WriteNow-SesBounceRate-Test");
    expect(names("Prod")).toEqual(
      expect.arrayContaining(["WriteNow-LibraryThrottles-Prod", "WriteNow-SesBounceRate-Prod"]),
    );
    expect(names("Prod")).not.toContain("WriteNow-AccountThrottles-Prod");
  });

  it("deploys the accounts and letters bundles behind the authorizer in Test, and in Prod only after the cutover", () => {
    const t = template(appStack("Test").stack);
    for (const name of ["Accounts", "Letters"]) {
      t.hasResourceProperties("AWS::Lambda::Function", {
        FunctionName: `WriteNow-${name}-Test`,
        Environment: {
          Variables: Match.objectLike({
            WRITENOW_SYSTEM_ACCOUNT_ID: "00000000-0000-4000-8000-000000000000",
          }),
        },
      });
    }
    t.resourcePropertiesCountIs("AWS::ApiGatewayV2::Route", { AuthorizationType: "JWT" }, 24);
    expect(JSON.stringify(t.findResources("AWS::IAM::Policy"))).toContain(
      "textract:DetectDocumentText",
    );
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-MigrateUsers-Test",
      Environment: {
        Variables: Match.objectLike({
          USER_POOL_ID: Match.anyValue(),
          EVENTS_TOPIC_ARN: Match.anyValue(),
        }),
      },
    });
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Accounts-Test",
      Environment: {
        Variables: Match.objectLike({
          USER_POOL_ID: Match.anyValue(),
          SCHEDULE_TARGET_ARN: Match.anyValue(),
        }),
      },
    });
    const userPolicies = JSON.stringify(t.findResources("AWS::IAM::Policy"));
    for (const action of [
      "cognito-idp:AdminDeleteUser",
      "cognito-idp:AdminCreateUser",
      "cognito-idp:ListUsers",
    ]) {
      expect(userPolicies).toContain(action);
    }
    for (const name of ["Schedules", "ScheduledShare"]) {
      t.hasResourceProperties("AWS::Lambda::Function", {
        FunctionName: `WriteNow-${name}-Test`,
        Environment: {
          Variables: Match.objectLike({
            SCHEDULED_SHARE_TABLE: Match.anyValue(),
            SITE_URL: Match.anyValue(),
          }),
        },
      });
    }
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Schedules-Test",
      Environment: {
        Variables: Match.objectLike({
          SCHEDULE_TARGET_ARN: Match.anyValue(),
          SCHEDULER_ROLE_ARN: Match.anyValue(),
        }),
      },
    });
    const schedulePolicies = JSON.stringify(t.findResources("AWS::IAM::Policy"));
    for (const action of ["scheduler:CreateSchedule", "scheduler:DeleteSchedule", "iam:PassRole"]) {
      expect(schedulePolicies).toContain(action);
    }
    expect(schedulePolicies).toContain("schedule/default/WriteNow-Share-*");
    t.hasResourceProperties("AWS::IAM::Role", {
      RoleName: "WriteNow-ShareSchedulerRole-Test",
      AssumeRolePolicyDocument: Match.objectLike({
        Statement: [Match.objectLike({ Principal: { Service: "scheduler.amazonaws.com" } })],
      }),
    });
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-ScheduledSharesDeadLetters-Test",
    });
    t.hasResourceProperties("AWS::Events::Rule", {
      Name: "WriteNow-WeeklyStatsSchedule-Test",
      ScheduleExpression: "cron(0 13 ? * MON *)",
    });
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Public-Test",
      Environment: { Variables: Match.objectLike({ LIBRARY_TABLE: Match.anyValue() }) },
    });
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Safety-Test",
      Environment: { Variables: Match.objectLike({ EVENTS_TOPIC_ARN: Match.anyValue() }) },
    });
    for (const name of ["Letters", "Public"]) {
      t.hasResourceProperties("AWS::Lambda::Function", {
        FunctionName: `WriteNow-${name}-Test`,
        Environment: {
          Variables: Match.objectLike({
            SITE_URL: Match.anyValue(),
            LETTER_TABLE: Match.anyValue(),
          }),
        },
      });
    }
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Letters-Test",
      Environment: { Variables: Match.objectLike({ UPLOADS_BUCKET: Match.anyValue() }) },
    });
    const policies = JSON.stringify(t.findResources("AWS::IAM::Policy"));
    for (const action of ["s3:PutObject", "s3:GetObject", "s3:DeleteObject", "s3:ListBucket"]) {
      expect(policies).toContain(`"${action}"`);
    }
    expect(policies).toContain("/uploads/*");
    expect(policies).toContain('"s3:prefix":["uploads/*"]');
    const prod = JSON.stringify(
      template(appStack("Prod").stack).findResources("AWS::Lambda::Function"),
    );
    expect(prod).not.toContain("WriteNow-Accounts-Prod");
    expect(prod).not.toContain("WriteNow-Letters-Prod");
    const publicProd = Object.values(
      template(appStack("Prod").stack).findResources("AWS::Lambda::Function"),
    ).find((resource) => JSON.stringify(resource).includes("WriteNow-Public-Prod"));
    expect(JSON.stringify(publicProd)).not.toContain("LETTER_TABLE");
    template(appStack("Test").stack).hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Notifications-Test",
      Environment: { Variables: Match.objectLike({ SITE_URL: Match.anyValue() }) },
    });
    expect(
      Object.values(template(appStack("Prod").stack).findResources("AWS::SQS::Queue")).map(
        (queue) => (queue as { Properties: { QueueName: string } }).Properties.QueueName,
      ),
    ).toEqual(["WriteNow-SupportMailDLQ-Prod"]);
  });

  it("lets the web app reach Cognito and tells it the pool and web client", () => {
    const t = template(appStack("Test").stack);
    expect(JSON.stringify(t.findResources("AWS::CloudFront::ResponseHeadersPolicy"))).toContain(
      "https://cognito-idp.us-east-1.amazonaws.com",
    );
    expect(JSON.stringify(t.findResources("AWS::CloudFront::ResponseHeadersPolicy"))).toContain(
      ".s3.us-east-1.amazonaws.com",
    );
    const markers = JSON.stringify(t.findResources("Custom::CDKBucketDeployment"));
    expect(markers).toContain("UserPoolClientweb");
  });

  it("serves the public catalogs in both stages, and writes the catalog where the stationery table exists", () => {
    for (const stage of ["Test", "Prod"] as const) {
      template(appStack(stage).stack).hasResourceProperties("AWS::ApiGatewayV2::Route", {
        RouteKey: "GET /v1/stationery",
        AuthorizationType: "NONE",
      });
    }
    template(appStack("Test").stack).resourceCountIs("AWS::CloudFormation::CustomResource", 1);
    template(appStack("Prod").stack).resourceCountIs("AWS::CloudFormation::CustomResource", 0);
  });

  it("depends on the stateful stack and never the reverse", () => {
    const { stack, stateful } = appStack("Test", TEST_DOMAIN);
    expect(stack.dependencies).toContain(stateful);
    expect(stateful.dependencies).toEqual([]);
  });

  it("has no unacknowledged cdk-nag findings, with or without a domain", () => {
    expect(findings(appStack("Test").stack)).toEqual([]);
    expect(findings(appStack("Prod").stack)).toEqual([]);
  });
});
