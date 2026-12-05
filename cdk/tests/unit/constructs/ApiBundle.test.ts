import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { ApiBundle } from "../../../lib/constructs/ApiBundle";
import { HttpApi } from "../../../lib/constructs/HttpApi";
import { UserPool } from "../../../lib/constructs/UserPool";
import { findings } from "../../../lib/nag";
import { healthRoutes } from "../../../../backend/src/controller/web-api/health/healthRoutes";
import { template, testStack } from "../../testApp";

function bundle(routes: ConstructorParameters<typeof ApiBundle>[2]["routes"]) {
  const stack = testStack();
  const http = new HttpApi(stack, "Http", { stage: "Test", allowOrigins: ["*"] });
  new ApiBundle(stack, "Health", {
    stage: "Test",
    api: http.api,
    bundle: "health",
    name: "Health",
    description: "GET /v1/health",
    routes,
  });
  return stack;
}

describe("ApiBundle", () => {
  it("builds one Lambda and one route per route list entry", () => {
    const t = template(bundle(healthRoutes));
    t.resourceCountIs("AWS::Lambda::Function", 1);
    t.resourceCountIs("AWS::ApiGatewayV2::Route", 1);
    t.hasResourceProperties("AWS::ApiGatewayV2::Route", {
      RouteKey: "GET /v1/health",
      AuthorizationType: "NONE",
    });
  });

  it("names each route by its position in the list", () => {
    const stack = bundle([
      { method: "GET", path: "/v1/a", minimumTier: "PUBLIC" },
      { method: "POST", path: "/v1/b", minimumTier: "PUBLIC" },
    ]);
    const ids = Object.keys(template(stack).findResources("AWS::ApiGatewayV2::Route"));
    expect(ids.some((id) => id.startsWith("HealthRoute0"))).toBe(true);
    expect(ids.some((id) => id.startsWith("HealthRoute1"))).toBe(true);
  });

  it("refuses a non-public route without an authorizer", () => {
    expect(() => bundle([{ method: "GET", path: "/v1/me", minimumTier: "USER" }])).toThrow(
      "GET /v1/me needs an authorizer.",
    );
  });

  it("puts routes above PUBLIC behind the Cognito JWT authorizer", () => {
    const stack = testStack();
    const users = new UserPool(stack, "Users", {
      stage: "Test",
      emailDomain: "writenow.social",
      region: "us-east-1",
      itestClient: true,
    });
    const http = new HttpApi(stack, "Http", {
      stage: "Test",
      allowOrigins: ["*"],
      userPool: { pool: users.pool, clients: users.audiences },
    });
    new ApiBundle(stack, "Accounts", {
      stage: "Test",
      api: http.api,
      bundle: "accounts",
      name: "Accounts",
      description: "me",
      routes: [
        { method: "GET", path: "/v1/me", minimumTier: "USER" },
        { method: "GET", path: "/v1/admin/x", minimumTier: "ADMIN" },
      ],
      ...(http.authorizer === undefined ? {} : { authorizer: http.authorizer }),
    });
    const t = template(stack);
    t.resourcePropertiesCountIs("AWS::ApiGatewayV2::Route", { AuthorizationType: "JWT" }, 2);
    t.hasResourceProperties("AWS::ApiGatewayV2::Authorizer", {
      AuthorizerType: "JWT",
      Name: "WriteNow-Cognito-Test",
      IdentitySource: ["$request.header.Authorization"],
      JwtConfiguration: Match.objectLike({ Audience: Match.anyValue() }),
    });
    const audience = (
      Object.values(t.findResources("AWS::ApiGatewayV2::Authorizer"))[0] as {
        Properties: { JwtConfiguration: { Audience: unknown[] } };
      }
    ).Properties.JwtConfiguration.Audience;
    expect(audience).toHaveLength(3);
    expect(findings(stack)).toEqual([]);
  });
});
