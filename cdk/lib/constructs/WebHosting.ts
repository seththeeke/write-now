import { Annotations, Duration, RemovalPolicy, Stack } from "aws-cdk-lib";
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
import type { ContentPath } from "../content";
import { acknowledge } from "../nag";

export interface WebHostingProps {
  stage: StageName;
  /** The web app's build output (web-app/dist). */
  webDistDir: string;
  /** Written to /config.json in the bucket; values may be tokens. */
  stageConfig: Record<string, unknown>;
  /** Origins the page may call besides itself, for the Content Security Policy. */
  connectSources: string[];
  /** Hosts images load from besides the site, such as presigned photo URLs. */
  imageSources?: string[];
  /** Custom domain names and their us-east-1 certificate, when the stage has a domain. */
  domain?: { names: string[]; certificate: ICertificate };
  /** Paths the web build prerendered into `<path>/index.html`. */
  prerenderedPaths?: readonly string[];
  /** Bucket content served under its own path, through origin access control. */
  extraOrigins?: ExtraOrigin[];
}

export interface ExtraOrigin {
  /** A short name for the behavior's resources, such as `Stationery`. */
  name: string;
  /** The bucket's name; its policy grants CloudFront read on the served prefix (`Bucket` `cloudFrontReadPrefixes`). */
  bucketName: string;
  path: ContentPath;
}

/** Removes a URL prefix, so `/stationery/a.png` reaches the origin as `<originPath>/a.png`. */
export function stripPrefixCode(prefix: string): string {
  return `function handler(event) {
  var request = event.request;
  if (request.uri.indexOf(${JSON.stringify(`${prefix}/`)}) === 0) {
    request.uri = request.uri.substring(${String(prefix.length)});
  }
  return request;
}`;
}

/**
 * The viewer-request function of the web behavior: a prerendered page path is
 * served from its `<path>/index.html` (`/` from `/index.html`), any other path
 * without a file extension from the app shell `/app.html`, so deep links load the
 * app, and files pass through (docs/specs/04-web-app.md section 2.1 rule 1).
 */
export function spaRewriteCode(pages: readonly string[]): string {
  const table = JSON.stringify(Object.fromEntries(pages.map((page) => [page, true])));
  return `function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var lastSegment = uri.substring(uri.lastIndexOf("/") + 1);
  if (lastSegment.indexOf(".") !== -1) {
    return request;
  }
  var path = uri.length > 1 && uri.charAt(uri.length - 1) === "/" ? uri.substring(0, uri.length - 1) : uri;
  var pages = ${table};
  if (pages[path] === true) {
    request.uri = path === "/" ? "/index.html" : path + "/index.html";
  } else {
    request.uri = "/app.html";
  }
  return request;
}`;
}

/**
 * Upload filters splitting a build into its HTML documents (the app shell and
 * every prerendered page, served no-cache) and everything else (cached for a
 * year). Documents are selected by excluding every file name with a dot except
 * the two document names, because excluding a directory would skip its files.
 */
export const DOCUMENT_EXCLUDES = ["*.*", "!index.html", "!app.html"];
export const ASSET_EXCLUDES = ["index.html", "**/index.html", "app.html", "config.json"];

export function contentSecurityPolicy(
  connectSources: string[],
  imageSources: string[] = [],
): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${["'self'", "data:", "blob:", ...imageSources].join(" ")}`,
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
 * `objectResource` is the destination's object ARN as cdk-nag prints it; without
 * one, every IAM5 finding on the handler is acknowledged, for a destination in
 * another stack, whose ARN cdk-nag prints as a stack output reference.
 */
export function acknowledgeDeploymentHandler(
  deployment: BucketDeployment,
  objectResource?: string,
): void {
  const handler = deployment.handlerRole.node.scope as IConstruct;
  const stack = Stack.of(deployment);
  const reason =
    "CDK-managed BucketDeployment handler: its runtime, basic execution policy and S3 grants on the asset and destination buckets are set by aws-cdk-lib.";
  acknowledge(
    handler,
    [
      "AwsSolutions-L1",
      "AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole]",
      ...["s3:GetObject*", "s3:GetBucket*", "s3:List*", "s3:DeleteObject*", "s3:Abort*"].map(
        (action) => `AwsSolutions-IAM5[Action::${action}]`,
      ),
      `AwsSolutions-IAM5[Resource::arn:${stack.partition}:s3:::cdk-hnb659fds-assets-<AWS::AccountId>-${stack.region}/*]`,
      objectResource === undefined
        ? "AwsSolutions-IAM5"
        : `AwsSolutions-IAM5[Resource::${objectResource}]`,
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
      code: FunctionCode.fromInline(spaRewriteCode(props.prerenderedPaths ?? ["/"])),
    });
    const headers = new ResponseHeadersPolicy(this, "Headers", {
      responseHeadersPolicyName: resourceName("WebHeaders", props.stage),
      securityHeadersBehavior: {
        contentSecurityPolicy: {
          contentSecurityPolicy: contentSecurityPolicy(props.connectSources, props.imageSources),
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
    for (const origin of props.extraOrigins ?? []) this.addContent(props.stage, origin, headers);
    const deployment = this.deploy(props);
    this.acknowledgeFindings(props, deployment);
  }

  /** The distribution's default CloudFront URL, which stays valid when a custom domain is added. */
  get defaultUrl(): string {
    return `https://${this.distribution.distributionDomainName}`;
  }

  /**
   * The bucket is referenced by name, so origin access control adds no policy
   * to the stateful stack, which grants read on the prefix itself.
   */
  private addContent(stage: StageName, origin: ExtraOrigin, headers: ResponseHeadersPolicy): void {
    const bucket = Bucket.fromBucketName(this, `${origin.name}Bucket`, origin.bucketName);
    const strip = new CloudFrontFunction(this, `${origin.name}Path`, {
      functionName: resourceName(`${origin.name}Path`, stage),
      code: FunctionCode.fromInline(stripPrefixCode(origin.path.urlPrefix)),
    });
    this.distribution.addBehavior(
      origin.path.pathPattern,
      S3BucketOrigin.withOriginAccessControl(bucket, { originPath: origin.path.originPath }),
      {
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: headers,
        compress: true,
        functionAssociations: [{ function: strip, eventType: FunctionEventType.VIEWER_REQUEST }],
      },
    );
    Annotations.of(this).acknowledgeWarning(
      "@aws-cdk/aws-cloudfront-origins:updateImportedBucketPolicyOac",
      "The stateful stack's bucket policy grants this account's distributions read on the served prefix.",
    );
  }

  private deploy(props: WebHostingProps): BucketDeployment {
    const noCache = [CacheControl.noCache()];
    const assets = new BucketDeployment(this, "Assets", {
      destinationBucket: this.bucket,
      sources: [
        Source.asset(props.webDistDir, {
          exclude: ASSET_EXCLUDES,
        }),
      ],
      cacheControl: [
        CacheControl.setPublic(),
        CacheControl.maxAge(Duration.days(365)),
        CacheControl.immutable(),
      ],
      prune: false,
    });
    new BucketDeployment(this, "Index", {
      destinationBucket: this.bucket,
      sources: [
        Source.asset(props.webDistDir, {
          exclude: DOCUMENT_EXCLUDES,
        }),
      ],
      cacheControl: noCache,
      prune: false,
      distribution: this.distribution,
      distributionPaths: ["/*"],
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
    const bucketId = Stack.of(this).getLogicalId(this.bucket.node.defaultChild as CfnBucket);
    acknowledgeDeploymentHandler(deployment, `<${bucketId}.Arn>/*`);
  }
}
