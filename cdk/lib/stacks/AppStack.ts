import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { healthRoutes } from "../../../backend/src/controller/web-api/health/healthRoutes";
import { domainNames, isProd, stageValue, type StageName } from "../config";
import { STATIONERY_ASSETS_DIR } from "../paths";
import { ApiBundle } from "../constructs/ApiBundle";
import { PRERENDERED_PATHS, QR_PATH, STATIONERY_PATH, STATIONERY_PREFIX } from "../content";
import { SesBounceAlarm, TableThrottleAlarm } from "../constructs/Alarm";
import { ApiDomain } from "../constructs/ApiDomain";
import { ContentUpload } from "../constructs/ContentUpload";
import { HttpApi } from "../constructs/HttpApi";
import { SiteDomain } from "../constructs/SiteDomain";
import { WebHosting } from "../constructs/WebHosting";
import type { StatefulStack } from "./StatefulStack";

export interface AppStackProps extends StackProps {
  stage: StageName;
  stateful: StatefulStack;
  webDistDir: string;
  /** Overrides cdk/assets/stationery, for tests. */
  stationeryDir?: string;
  /** Overrides blueprint.config.json's domain, for tests. */
  domain?: ReturnType<typeof domainNames>;
}

/**
 * The HTTP API with its bundles, web hosting with the stage config.json, and the
 * stage's domain records (docs/standards/aws.md section 5). Replaceable; it
 * receives stateful resources from the stateful stack and never the reverse.
 */
export class AppStack extends Stack {
  readonly apiUrl: string;
  readonly webUrl: string;
  /** Outputs the pipeline's verification steps read. */
  readonly apiUrlOutput: CfnOutput;
  readonly webUrlOutput: CfnOutput;

  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);
    this.addStackDependency(props.stateful);
    const names = props.domain === undefined ? domainNames(props.stage) : props.domain;
    const siteDomain =
      names === null
        ? undefined
        : new SiteDomain(this, "SiteDomain", {
            name: names.site,
            hostedZoneId: names.hostedZoneId,
            zoneName: names.zoneName,
          });

    const http = new HttpApi(this, "HttpApi", {
      stage: props.stage,
      allowOrigins: names === null ? ["*"] : [`https://${names.site}`],
    });
    new ApiBundle(this, "Health", {
      stage: props.stage,
      api: http.api,
      bundle: "health",
      name: "Health",
      description: "GET /v1/health",
      routes: healthRoutes,
    });
    this.apiUrl =
      names === null
        ? http.url
        : new ApiDomain(this, "ApiDomain", {
            name: names.api,
            hostedZoneId: names.hostedZoneId,
            zoneName: names.zoneName,
            api: http.api,
          }).url;

    const stationery = props.stateful.stationery;
    const web = new WebHosting(this, "Web", {
      stage: props.stage,
      webDistDir: props.webDistDir,
      stageConfig: { stage: stageValue(props.stage), apiUrl: this.apiUrl },
      connectSources: [
        names === null ? `https://*.execute-api.${this.region}.amazonaws.com` : this.apiUrl,
      ],
      prerenderedPaths: PRERENDERED_PATHS,
      extraOrigins: [
        ...(stationery === undefined
          ? []
          : [{ name: "Stationery", bucketName: stationery.bucketName, path: STATIONERY_PATH }]),
        { name: "Qr", bucketName: props.stateful.attachments.bucketName, path: QR_PATH },
      ],
      ...(siteDomain === undefined || names === null
        ? {}
        : { domain: { names: [names.site], certificate: siteDomain.certificate } }),
    });
    siteDomain?.pointAt(web.distribution);
    if (stationery !== undefined) {
      new ContentUpload(this, "Stationery", {
        bucket: stationery.bucket,
        sourceDir: props.stationeryDir ?? STATIONERY_ASSETS_DIR,
        keyPrefix: STATIONERY_PREFIX,
      });
    }
    this.webUrl = names === null ? web.defaultUrl : `https://${names.site}`;

    this.addAlarms(props);

    this.apiUrlOutput = new CfnOutput(this, "ApiUrl", {
      value: this.apiUrl,
      description: "The stage API base URL.",
    });
    this.webUrlOutput = new CfnOutput(this, "WebUrl", {
      value: this.webUrl,
      description: "The stage web URL.",
    });
    new CfnOutput(this, "WebDefaultUrl", {
      value: web.defaultUrl,
      description: "The CloudFront default URL.",
    });
  }

  /**
   * Stage alarms beyond those each construct adds for itself (Function, HttpApi):
   * throttles on every table, and in Prod the account's SES bounce rate, which one
   * alarm covers for both stages (docs/specs/02-infrastructure.md section 6).
   */
  private addAlarms(props: AppStackProps): void {
    const tables = [
      ["Library", props.stateful.library],
      ...Object.entries(props.stateful.legacy),
    ] as const;
    for (const [name, table] of tables) {
      new TableThrottleAlarm(this, `${name}TableAlarm`, {
        stage: props.stage,
        table: table.table,
        name,
      });
    }
    if (isProd(props.stage)) new SesBounceAlarm(this, "SesAlarm", { stage: props.stage });
  }
}
