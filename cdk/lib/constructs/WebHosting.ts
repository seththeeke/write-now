import { Duration, RemovalPolicy, Stack } from "aws-cdk-lib";
import type { ICertificate } from "aws-cdk-lib/aws-certificatemanager";
import {
  AllowedMethods,
  CachePolicy,
  Distribution,
  FunctionCode,
  FunctionEventType,
  Function as CloudFrontFunction,
  HeadersFrameOption,
  HeadersReferrerPolicy,
  PriceClass,
  ResponseHeadersPolicy,
  SecurityPolicyProtocol,
  ViewerProtocolPolicy,
} from "aws-cdk-lib/aws-cloudfront";
import { S3BucketOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
  ObjectOwnership,
  type CfnBucket,
  type IBucket,
} from "aws-cdk-lib/aws-s3";
import { BucketDeployment, CacheControl, Source } from "aws-cdk-lib/aws-s3-deployment";
import { Construct, type IConstruct } from "constructs";
import { bucketName, resourceName, type StageName } from "../config";
import { acknowledge } from "../nag";

export interface WebHostingProps {
  stage: StageName;
  /** The web app's build output (web-app/dist). */
  webDistDir: string;
  /** Written to /config.json in the bucket; values may be tokens. */
  stageConfig: Record<string, string>;
  /** Origins the page may call besides itself, for the Content Security Policy. */
  connectSources: string[];
  /** Custom domain names and their us-east-1 certificate, when the stage has a domain. */
  domain?: { names: string[]; certificate: ICertificate };
}

/** Rewrites any path without a file extension to /index.html, so deep links load the app. */
export const SPA_REWRITE_CODE = `function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var lastSegment = uri.substring(uri.lastIndexOf("/") + 1);
  if (lastSegment.indexOf(".") === -1) {
    request.uri = "/index.html";
  }
  return request;
}`;

export function contentSecurityPolicy(connectSources: string[]): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${["'self'", ...connectSources].join(" ")}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/**
 * The upload handler is a CDK-managed singleton Lambda whose runtime, managed
 * policy and S3 wildcards aws-cdk-lib sets; acknowledging on its scope covers it.
 */
function acknowledgeDeploymentHandler(deployment: BucketDeployment, bucket: IBucket): void {
  const handler = deployment.handlerRole.node.scope as IConstruct;
  const stack = Stack.of(bucket);
  const bucketId = stack.getLogicalId(bucket.node.defaultChild as CfnBucket);
  const reason =
    "CDK-managed BucketDeployment handler: its runtime, basic execution policy and S3 grants on the asset and web buckets are set by aws-cdk-lib.";
  acknowledge(
    handler,
    [
      "AwsSolutions-L1",
      "AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole]",
      ...["s3:GetObject*", "s3:GetBucket*", "s3:List*", "s3:DeleteObject*", "s3:Abort*"].map(
        (action) => `AwsSolutions-IAM5[Action::${action}]`,
      ),
      `AwsSolutions-IAM5[Resource::arn:${stack.partition}:s3:::cdk-hnb659fds-assets-<AWS::AccountId>-${stack.region}/*]`,
      `AwsSolutions-IAM5[Resource::<${bucketId}.Arn>/*]`,
      "AwsSolutions-IAM5[Resource::*]",
    ].map((id) => ({ id, reason })),
  );
}

/**
 * Web hosting (docs/standards/aws.md section 11): a private bucket behind
 * CloudFront with origin access control, the SPA rewrite function, security
 * headers, price class 100, and the stage /config.json. index.html and
 * config.json are served no-cache; hashed assets for one year, immutable.
 */
export class WebHosting extends Construct {
  /* Typed as IBucket because Bucket's optional isWebsite does not satisfy IBucket under exactOptionalPropertyTypes. */
  readonly bucket: IBucket;
  readonly distribution: Distribution;

  constructor(scope: Construct, id: string, props: WebHostingProps) {
    super(scope, id);
    this.bucket = new Bucket(this, "Bucket", {
      bucketName: bucketName("web", props.stage, Stack.of(this).account),
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
    }) as IBucket;
    const rewrite = new CloudFrontFunction(this, "SpaRewrite", {
      functionName: resourceName("SpaRewrite", props.stage),
      code: FunctionCode.fromInline(SPA_REWRITE_CODE),
    });
    const headers = new ResponseHeadersPolicy(this, "Headers", {
      responseHeadersPolicyName: resourceName("WebHeaders", props.stage),
      securityHeadersBehavior: {
        contentSecurityPolicy: {
          contentSecurityPolicy: contentSecurityPolicy(props.connectSources),
          override: true,
        },
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          includeSubdomains: true,
          override: true,
        },
        contentTypeOptions: { override: true },
        referrerPolicy: {
          referrerPolicy: HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        frameOptions: { frameOption: HeadersFrameOption.DENY, override: true },
      },
    });
    this.distribution = new Distribution(this, "Distribution", {
      comment: resourceName("Web", props.stage),
      defaultRootObject: "index.html",
      priceClass: PriceClass.PRICE_CLASS_100,
      ...(props.domain === undefined
        ? {}
        : {
            domainNames: props.domain.names,
            certificate: props.domain.certificate,
            minimumProtocolVersion: SecurityPolicyProtocol.TLS_V1_2_2021,
          }),
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(this.bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: headers,
        compress: true,
        functionAssociations: [{ function: rewrite, eventType: FunctionEventType.VIEWER_REQUEST }],
      },
    });
    const deployment = this.deploy(props);
    this.acknowledgeFindings(props, deployment);
  }

  /** The distribution's default CloudFront URL, which stays valid when a custom domain is added. */
  get defaultUrl(): string {
    return `https://${this.distribution.distributionDomainName}`;
  }

  private deploy(props: WebHostingProps): BucketDeployment {
    const noCache = [CacheControl.noCache()];
    const assets = new BucketDeployment(this, "Assets", {
      destinationBucket: this.bucket,
      sources: [Source.asset(props.webDistDir, { exclude: ["index.html", "config.json"] })],
      cacheControl: [
        CacheControl.setPublic(),
        CacheControl.maxAge(Duration.days(365)),
        CacheControl.immutable(),
      ],
      prune: false,
    });
    new BucketDeployment(this, "Index", {
      destinationBucket: this.bucket,
      sources: [Source.asset(props.webDistDir, { exclude: ["*", "!index.html"] })],
      cacheControl: noCache,
      prune: false,
      distribution: this.distribution,
      distributionPaths: ["/index.html", "/"],
    });
    new BucketDeployment(this, "Config", {
      destinationBucket: this.bucket,
      sources: [Source.jsonData("config.json", props.stageConfig)],
      cacheControl: noCache,
      prune: false,
      distribution: this.distribution,
      distributionPaths: ["/config.json"],
    });
    return assets;
  }

  private acknowledgeFindings(props: WebHostingProps, deployment: BucketDeployment): void {
    acknowledge(this.bucket, [
      {
        id: "AwsSolutions-S1",
        reason: "The web bucket holds only the public build; CloudFront metrics cover access.",
      },
    ]);
    acknowledge(this.distribution, [
      {
        id: "AwsSolutions-CFR1",
        reason: "WriteNow serves every country; there is no geo restriction requirement.",
      },
      {
        id: "AwsSolutions-CFR2",
        reason:
          "A WAF web ACL costs more than the whole stage at current traffic; API throttling protects the backend.",
      },
      {
        id: "AwsSolutions-CFR3",
        reason:
          "Access logs are not kept at current traffic; CloudFront metrics and API access logs cover operations.",
      },
      ...(props.domain === undefined
        ? [
            {
              id: "AwsSolutions-CFR4",
              reason:
                "Without a custom domain the default CloudFront certificate is used, whose TLS floor cannot be set.",
            },
          ]
        : []),
    ]);
    acknowledgeDeploymentHandler(deployment, this.bucket);
  }
}
