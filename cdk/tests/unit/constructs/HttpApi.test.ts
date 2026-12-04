import { describe, expect, it } from "vitest";
import { ACCESS_LOG_FORMAT, HttpApi } from "../../../lib/constructs/HttpApi";
import { template, testStack } from "../../testApp";

describe("HttpApi", () => {
  it("sets CORS, JSON access logs and default throttling", () => {
    const stack = testStack();
    const http = new HttpApi(stack, "Http", {
      stage: "Test",
      allowOrigins: ["https://test.writenow.social"],
    });
    const t = template(stack);
    t.hasResourceProperties("AWS::ApiGatewayV2::Api", {
      Name: "WriteNow-Api-Test",
      ProtocolType: "HTTP",
      CorsConfiguration: {
        AllowOrigins: ["https://test.writenow.social"],
        AllowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        AllowHeaders: ["authorization", "content-type"],
      },
    });
    t.hasResourceProperties("AWS::ApiGatewayV2::Stage", {
      StageName: "$default",
      AccessLogSettings: { Format: ACCESS_LOG_FORMAT },
      DefaultRouteSettings: { ThrottlingRateLimit: 20, ThrottlingBurstLimit: 40 },
    });
    t.hasResourceProperties("AWS::Logs::LogGroup", {
      LogGroupName: "/aws/apigateway/WriteNow-Api-Test",
      RetentionInDays: 14,
    });
    expect(stack.resolve(http.url)).toBeDefined();
  });

  it("logs every field operations needs", () => {
    expect(Object.keys(JSON.parse(ACCESS_LOG_FORMAT) as object)).toEqual([
      "requestId",
      "routeKey",
      "status",
      "latencyMs",
      "integrationError",
      "sourceIp",
      "time",
    ]);
  });

  it("alarms on more than 5 server errors in 5 minutes", () => {
    const stack = testStack();
    new HttpApi(stack, "Http", { stage: "Test", allowOrigins: ["https://test.writenow.social"] });
    template(stack).hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-Api5xx-Test",
      MetricName: "5xx",
      Namespace: "AWS/ApiGateway",
      Statistic: "Sum",
      Period: 300,
      Threshold: 5,
    });
  });
});
