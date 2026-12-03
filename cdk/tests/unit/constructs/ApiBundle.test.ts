import { describe, expect, it } from "vitest";
import { ApiBundle } from "../../../lib/constructs/ApiBundle";
import { HttpApi } from "../../../lib/constructs/HttpApi";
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

  it("refuses a non-public route until an authorizer exists", () => {
    expect(() => bundle([{ method: "GET", path: "/v1/me", minimumTier: "USER" }])).toThrow(
      "GET /v1/me needs an authorizer; only PUBLIC routes are supported yet.",
    );
  });
});
