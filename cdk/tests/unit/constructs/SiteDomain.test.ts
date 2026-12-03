import { Distribution } from "aws-cdk-lib/aws-cloudfront";
import { HttpOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import { describe, it } from "vitest";
import { SiteDomain } from "../../../lib/constructs/SiteDomain";
import { template, testStack } from "../../testApp";

describe("SiteDomain", () => {
  it("creates a DNS-validated certificate and A and AAAA aliases to the distribution", () => {
    const stack = testStack();
    const domain = new SiteDomain(stack, "Site", {
      name: "test.writenow.social",
      hostedZoneId: "Z0000000000TEST",
      zoneName: "writenow.social",
    });
    const distribution = new Distribution(stack, "Dist", {
      defaultBehavior: { origin: new HttpOrigin("example.com") },
      domainNames: ["test.writenow.social"],
      certificate: domain.certificate,
    });
    domain.pointAt(distribution);
    const t = template(stack);
    t.hasResourceProperties("AWS::CertificateManager::Certificate", {
      DomainName: "test.writenow.social",
      ValidationMethod: "DNS",
      DomainValidationOptions: [
        { DomainName: "test.writenow.social", HostedZoneId: "Z0000000000TEST" },
      ],
    });
    t.hasResourceProperties("AWS::Route53::RecordSet", {
      Name: "test.writenow.social.",
      Type: "A",
    });
    t.hasResourceProperties("AWS::Route53::RecordSet", {
      Name: "test.writenow.social.",
      Type: "AAAA",
    });
  });
});
