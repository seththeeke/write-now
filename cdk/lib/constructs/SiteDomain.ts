import { Certificate, CertificateValidation } from "aws-cdk-lib/aws-certificatemanager";
import type { Distribution } from "aws-cdk-lib/aws-cloudfront";
import {
  AaaaRecord,
  ARecord,
  PublicHostedZone,
  RecordTarget,
  type IHostedZone,
} from "aws-cdk-lib/aws-route53";
import { CloudFrontTarget } from "aws-cdk-lib/aws-route53-targets";
import { Construct } from "constructs";

export interface DomainProps {
  /** The host name, for example test.writenow.social. */
  name: string;
  hostedZoneId: string;
  /** The zone's apex, for example writenow.social. */
  zoneName: string;
}

/** The hosted zone by its attributes, never looked up, so synth needs no Route 53 access. */
export function hostedZone(scope: Construct, props: DomainProps): IHostedZone {
  return PublicHostedZone.fromHostedZoneAttributes(scope, "Zone", {
    hostedZoneId: props.hostedZoneId,
    zoneName: props.zoneName,
  });
}

/**
 * The site's DNS-validated certificate and, once the distribution exists, its
 * A and AAAA alias records (docs/standards/aws.md section 12).
 */
export class SiteDomain extends Construct {
  readonly certificate: Certificate;
  private readonly zone: IHostedZone;
  private readonly name: string;

  constructor(scope: Construct, id: string, props: DomainProps) {
    super(scope, id);
    this.name = props.name;
    this.zone = hostedZone(this, props);
    this.certificate = new Certificate(this, "Certificate", {
      domainName: props.name,
      validation: CertificateValidation.fromDns(this.zone),
    });
  }

  pointAt(distribution: Distribution): void {
    const target = RecordTarget.fromAlias(new CloudFrontTarget(distribution));
    new ARecord(this, "A", { zone: this.zone, recordName: this.name, target });
    new AaaaRecord(this, "Aaaa", { zone: this.zone, recordName: this.name, target });
  }
}
