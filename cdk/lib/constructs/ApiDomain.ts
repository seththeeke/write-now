import { ApiMapping, DomainName, type HttpApi as HttpApiV2 } from "aws-cdk-lib/aws-apigatewayv2";
import { Certificate, CertificateValidation } from "aws-cdk-lib/aws-certificatemanager";
import { AaaaRecord, ARecord, RecordTarget } from "aws-cdk-lib/aws-route53";
import { ApiGatewayv2DomainProperties } from "aws-cdk-lib/aws-route53-targets";
import { Construct } from "constructs";
import { hostedZone, type DomainProps } from "./SiteDomain";

/** The API's custom domain: certificate, domain name, mapping and alias records. */
export class ApiDomain extends Construct {
  readonly url: string;

  constructor(scope: Construct, id: string, props: DomainProps & { api: HttpApiV2 }) {
    super(scope, id);
    const zone = hostedZone(this, props);
    const certificate = new Certificate(this, "Certificate", {
      domainName: props.name,
      validation: CertificateValidation.fromDns(zone),
    });
    const domainName = new DomainName(this, "DomainName", { domainName: props.name, certificate });
    new ApiMapping(this, "Mapping", { api: props.api, domainName });
    const target = RecordTarget.fromAlias(
      new ApiGatewayv2DomainProperties(
        domainName.regionalDomainName,
        domainName.regionalHostedZoneId,
      ),
    );
    new ARecord(this, "A", { zone, recordName: props.name, target });
    new AaaaRecord(this, "Aaaa", { zone, recordName: props.name, target });
    this.url = `https://${props.name}`;
  }
}
