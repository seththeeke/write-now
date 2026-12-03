import { describe, expect, it } from "vitest";
import { ApiDomain } from "../../../lib/constructs/ApiDomain";
import { HttpApi } from "../../../lib/constructs/HttpApi";
import { template, testStack } from "../../testApp";

describe("ApiDomain", () => {
  it("maps the API to its domain with a certificate and alias records", () => {
    const stack = testStack();
    const http = new HttpApi(stack, "Http", { stage: "Test", allowOrigins: ["*"] });
    const domain = new ApiDomain(stack, "ApiDomain", {
      name: "api.test.writenow.social",
      hostedZoneId: "Z0000000000TEST",
      zoneName: "writenow.social",
      api: http.api,
    });
    const t = template(stack);
    t.hasResourceProperties("AWS::CertificateManager::Certificate", {
      DomainName: "api.test.writenow.social",
    });
    t.hasResourceProperties("AWS::ApiGatewayV2::DomainName", {
      DomainName: "api.test.writenow.social",
    });
    t.resourceCountIs("AWS::ApiGatewayV2::ApiMapping", 1);
    t.hasResourceProperties("AWS::Route53::RecordSet", {
      Name: "api.test.writenow.social.",
      Type: "A",
    });
    t.hasResourceProperties("AWS::Route53::RecordSet", {
      Name: "api.test.writenow.social.",
      Type: "AAAA",
    });
    expect(domain.url).toBe("https://api.test.writenow.social");
  });
});
