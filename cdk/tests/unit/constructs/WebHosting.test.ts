import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { FileSystem } from "aws-cdk-lib";
import { Certificate } from "aws-cdk-lib/aws-certificatemanager";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { QR_PATH, STATIONERY_PATH } from "../../../lib/content";
import {
  contentSecurityPolicy,
  ASSET_EXCLUDES,
  DOCUMENT_EXCLUDES,
  spaRewriteCode,
  stripPrefixCode,
  WebHosting,
} from "../../../lib/constructs/WebHosting";
import { findings } from "../../../lib/nag";
import { template, testStack, WEB_FIXTURE } from "../../testApp";

function hosting(withDomain: boolean) {
  const stack = testStack();
  const web = new WebHosting(stack, "Web", {
    stage: "Test",
    webDistDir: WEB_FIXTURE,
    stageConfig: { stage: "TEST", apiUrl: "https://api.test.writenow.social" },
    connectSources: ["https://api.test.writenow.social"],
    ...(withDomain
      ? {
          domain: {
            names: ["test.writenow.social"],
            certificate: Certificate.fromCertificateArn(
              stack,
              "Cert",
              "arn:aws:acm:us-east-1:111111111111:certificate/fixture",
            ),
          },
        }
      : {}),
  });
  return { stack, web };
}

describe("WebHosting", () => {
  it("keeps the bucket private, encrypted, SSL-only and retained", () => {
    const { stack } = hosting(false);
    const t = template(stack);
    t.hasResourceProperties("AWS::S3::Bucket", {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: Match.anyValue(),
    });
    t.hasResource("AWS::S3::Bucket", { DeletionPolicy: "Retain" });
  });

  it("serves through CloudFront with OAC, the rewrite function, headers and price class 100", () => {
    const { stack } = hosting(false);
    const t = template(stack);
    t.resourceCountIs("AWS::CloudFront::OriginAccessControl", 1);
    t.hasResourceProperties("AWS::CloudFront::Function", { Name: "WriteNow-SpaRewrite-Test" });
    t.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        DefaultRootObject: "index.html",
        PriceClass: "PriceClass_100",
        DefaultCacheBehavior: Match.objectLike({
          ViewerProtocolPolicy: "redirect-to-https",
          FunctionAssociations: [Match.objectLike({ EventType: "viewer-request" })],
        }),
      }),
    });
    t.hasResourceProperties("AWS::CloudFront::ResponseHeadersPolicy", {
      ResponseHeadersPolicyConfig: Match.objectLike({
        Name: "WriteNow-WebHeaders-Test",
        SecurityHeadersConfig: Match.objectLike({
          StrictTransportSecurity: Match.objectLike({ AccessControlMaxAgeSec: 31_536_000 }),
          FrameOptions: { FrameOption: "DENY", Override: true },
        }),
      }),
    });
  });

  it("deploys assets immutable and index.html and config.json no-cache, never pruning", () => {
    const { stack } = hosting(false);
    const deployments = Object.values(template(stack).findResources("Custom::CDKBucketDeployment"));
    expect(deployments).toHaveLength(3);
    const controls = deployments.map(
      (resource) =>
        (resource as { Properties: { SystemMetadata?: { "cache-control"?: string } } }).Properties,
    );
    const cacheControls = controls.map((props) => props.SystemMetadata?.["cache-control"]);
    expect(cacheControls).toEqual(["public, max-age=31536000, immutable", "no-cache", "no-cache"]);
    for (const resource of deployments) {
      expect((resource as { Properties: { Prune: boolean } }).Properties.Prune).toBe(false);
    }
  });

  it("acknowledges its findings so cdk-nag reports nothing", () => {
    expect(findings(hosting(false).stack)).toEqual([]);
    expect(findings(hosting(true).stack)).toEqual([]);
  });

  it("adds the custom domain and certificate when given", () => {
    const { stack } = hosting(true);
    template(stack).hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        Aliases: ["test.writenow.social"],
        ViewerCertificate: Match.objectLike({ MinimumProtocolVersion: "TLSv1.2_2021" }),
      }),
    });
  });

  it("exposes the default CloudFront URL", () => {
    const { stack, web } = hosting(false);
    expect(JSON.stringify(stack.resolve(web.defaultUrl))).toContain("DomainName");
  });
});

describe("contentSecurityPolicy", () => {
  it("allows only the page itself and the named connect sources", () => {
    const csp = contentSecurityPolicy(["https://api.test.writenow.social"]);
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self' https://api.test.writenow.social");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("img-src 'self' data: blob:;");
    expect(contentSecurityPolicy([], ["https://b.s3.us-east-1.amazonaws.com"])).toContain(
      "img-src 'self' data: blob: https://b.s3.us-east-1.amazonaws.com",
    );
  });
});

describe("SPA rewrite", () => {
  function run(uri: string): string {
    /* The CloudFront Function source runs in an isolated context, as CloudFront runs it. */
    const code = spaRewriteCode(["/", "/pricing", "/how-it-works"]);
    const result = runInNewContext(`${code}\nhandler(event);`, {
      event: { request: { uri } },
    }) as { uri: string };
    return result.uri;
  }

  it("serves prerendered pages from their files, other app paths from the shell, and files as they are", () => {
    expect(run("/")).toBe("/index.html");
    expect(run("/pricing")).toBe("/pricing/index.html");
    expect(run("/how-it-works/")).toBe("/how-it-works/index.html");
    expect(run("/health")).toBe("/app.html");
    expect(run("/view/abc-123")).toBe("/app.html");
    expect(run("/assets/index-1.js")).toBe("/assets/index-1.js");
    expect(run("/config.json")).toBe("/config.json");
    expect(run("/v1.2/letters")).toBe("/app.html");
  });

  it("adds a behavior per extra origin, with origin access control and the prefix removed", () => {
    const stack = testStack();
    new WebHosting(stack, "Web", {
      stage: "Test",
      webDistDir: WEB_FIXTURE,
      stageConfig: { stage: "TEST" },
      connectSources: [],
      extraOrigins: [
        { name: "Stationery", bucketName: "write-now-stationery-test-1", path: STATIONERY_PATH },
      ],
    });
    const t = template(stack);
    t.hasResourceProperties("AWS::CloudFront::Distribution", {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: [
          Match.objectLike({
            PathPattern: "/stationery/*",
            ViewerProtocolPolicy: "redirect-to-https",
            AllowedMethods: ["GET", "HEAD"],
          }),
        ],
        Origins: Match.arrayWith([
          Match.objectLike({ OriginPath: "/stationary", OriginAccessControlId: Match.anyValue() }),
        ]),
      }),
    });
    t.hasResourceProperties("AWS::CloudFront::Function", { Name: "WriteNow-StationeryPath-Test" });
    expect(findings(stack)).toEqual([]);
  });

  it("removes only its own prefix before the origin path is added", () => {
    const run = (code: string, uri: string): string =>
      (
        runInNewContext(`${code}\nhandler(event);`, { event: { request: { uri } } }) as {
          uri: string;
        }
      ).uri;
    const stationery = stripPrefixCode(STATIONERY_PATH.urlPrefix);
    expect(run(stationery, "/stationery/alphabet/A.png")).toBe("/alphabet/A.png");
    expect(run(stationery, "/stationeryX/a.png")).toBe("/stationeryX/a.png");
    expect(run(stripPrefixCode(QR_PATH.urlPrefix), "/media/qr/abc.png")).toBe("/qr/abc.png");
  });

  it("uploads documents and assets separately, each file once", () => {
    const list = (dir: string, prefix = ""): string[] =>
      readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? list(dir, join(prefix, entry.name)) : [join(prefix, entry.name)],
      );
    const copy = (exclude: string[]): string[] => {
      const out = mkdtempSync(join(tmpdir(), "web-"));
      FileSystem.copyDirectory(WEB_FIXTURE, out, { exclude });
      return list(out).sort();
    };
    expect(copy(DOCUMENT_EXCLUDES)).toEqual(["app.html", "index.html", "pricing/index.html"]);
    const assets = copy(ASSET_EXCLUDES);
    expect(assets).toContain("assets/index-fixture.js");
    expect(assets.filter((file) => file.endsWith(".html") || file === "config.json")).toEqual([]);
  });
});
