import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { findings } from "../../../lib/nag";
import { AppStack } from "../../../lib/stacks/AppStack";
import { StatefulStack } from "../../../lib/stacks/StatefulStack";
import { template, TEST_DOMAIN, testApp, WEB_FIXTURE } from "../../testApp";

function appStack(stage: "Test" | "Prod", domain?: typeof TEST_DOMAIN | null) {
  const app = testApp();
  const env = { region: "us-east-1" };
  const stateful = new StatefulStack(app, "Stateful", { stage, env });
  const stack = new AppStack(app, "App", {
    stage,
    env,
    stateful,
    webDistDir: WEB_FIXTURE,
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
    const { stack } = appStack("Prod");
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
