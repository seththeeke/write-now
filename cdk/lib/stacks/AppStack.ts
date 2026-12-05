import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { accountsRoutes } from "../../../backend/src/controller/web-api/accounts/accountsRoutes";
import { lettersRoutes } from "../../../backend/src/controller/web-api/letters/lettersRoutes";
import { safetyRoutes } from "../../../backend/src/controller/web-api/safety/safetyRoutes";
import { healthRoutes } from "../../../backend/src/controller/web-api/health/healthRoutes";
import { publicRoutes } from "../../../backend/src/controller/web-api/public/publicRoutes";
import {
  domainNames,
  EMAIL_DOMAIN,
  isProd,
  stageValue,
  SYSTEM_ACCOUNT_IDS,
  type StageName,
} from "../config";
import { catalogVersion, STATIONERY_ASSETS_DIR } from "../paths";
import { ApiBundle } from "../constructs/ApiBundle";
import type { Function } from "../constructs/Function";
import { Notifications } from "../constructs/Notifications";
import {
  PRERENDERED_PATHS,
  QR_PATH,
  QR_PREFIX,
  STATIONERY_PATH,
  STATIONERY_PREFIX,
  UPLOADS_PREFIX,
} from "../content";
import { SesBounceAlarm, TableThrottleAlarm } from "../constructs/Alarm";
import { ApiDomain } from "../constructs/ApiDomain";
import { CatalogWriter } from "../constructs/CatalogWriter";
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
      userPool: { pool: props.stateful.userPool.pool, clients: props.stateful.userPool.audiences },
    });
    new ApiBundle(this, "Health", {
      stage: props.stage,
      api: http.api,
      bundle: "health",
      name: "Health",
      description: "GET /v1/health",
      routes: healthRoutes,
    });
    const publicBundle = new ApiBundle(this, "Public", {
      stage: props.stage,
      api: http.api,
      bundle: "public",
      name: "Public",
      description: "Public catalogs and letters",
      routes: publicRoutes,
    });
    const stationeryTable = props.stateful.legacy.Stationery;
    if (stationeryTable !== undefined) {
      new CatalogWriter(this, "StationeryCatalog", {
        stage: props.stage,
        table: stationeryTable,
        version: catalogVersion(),
      });
    }
    const bundles = this.addAccountBundles(props, http);
    /* Letters publish shares and opens, safety publishes reports. */
    const notifications = this.addNotifications(props, [bundles.letters, bundles.safety]);
    const sitePages = [
      ...this.addPublicLetters(props, publicBundle),
      ...[bundles.letters],
      ...notifications,
    ].flatMap((bundle) =>
      bundle === undefined ? [] : [bundle instanceof ApiBundle ? bundle.handler : bundle],
    );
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
    /* Photos upload to and load from the attachments bucket through presigned URLs. */
    const bucket = props.stateful.attachments.bucketName;
    const uploadHosts = [
      `https://${bucket}.s3.${this.region}.amazonaws.com`,
      `https://${bucket}.s3.amazonaws.com`,
    ];
    const web = new WebHosting(this, "Web", {
      stage: props.stage,
      webDistDir: props.webDistDir,
      stageConfig: {
        stage: stageValue(props.stage),
        apiUrl: this.apiUrl,
        auth: {
          mode: "cognito",
          region: this.region,
          userPoolId: props.stateful.userPool.pool.userPoolId,
          userPoolClientId: props.stateful.userPool.clients.web.userPoolClientId,
        },
      },
      connectSources: [
        `https://cognito-idp.${this.region}.amazonaws.com`,
        names === null ? `https://*.execute-api.${this.region}.amazonaws.com` : this.apiUrl,
        ...uploadHosts,
      ],
      imageSources: uploadHosts,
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
    /* Share links and QR codes point at the site. */
    for (const fn of sitePages) fn.function.addEnvironment("SITE_URL", this.webUrl);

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
   * The accounts and letters bundles (docs/specs/03-backend.md section 5). They read
   * the legacy-shaped tables, which Prod holds only after the cutover imports them,
   * so Prod creates them then (docs/specs/02-infrastructure.md section 7.1).
   */
  private addAccountBundles(
    props: AppStackProps,
    http: HttpApi,
  ): { letters?: ApiBundle; safety?: ApiBundle } {
    const { Account: accountTable, Document: letterTable } = props.stateful.legacy;
    if (accountTable === undefined || letterTable === undefined) return {};
    const created: { letters?: ApiBundle; safety?: ApiBundle } = {};
    const library = props.stateful.library;
    const bundles = [
      {
        id: "Accounts",
        bundle: "accounts",
        description: "GET and PATCH /v1/me",
        routes: accountsRoutes,
      },
      {
        id: "Letters",
        bundle: "letters",
        description: "Letters in the library",
        routes: lettersRoutes,
      },
      {
        id: "Safety",
        bundle: "safety",
        description: "Blocks and reports",
        routes: safetyRoutes,
      },
    ];
    for (const spec of bundles) {
      const bundle = new ApiBundle(this, spec.id, {
        stage: props.stage,
        api: http.api,
        bundle: spec.bundle,
        name: spec.id,
        description: spec.description,
        routes: spec.routes,
        ...(http.authorizer === undefined ? {} : { authorizer: http.authorizer }),
        environment: {
          ACCOUNT_TABLE: accountTable.tableName,
          LETTER_TABLE: letterTable.tableName,
          LIBRARY_TABLE: library.tableName,
          WRITENOW_SYSTEM_ACCOUNT_ID: SYSTEM_ACCOUNT_IDS[props.stage],
          ...(spec.bundle === "letters"
            ? { UPLOADS_BUCKET: props.stateful.attachments.bucketName }
            : {}),
        },
      });
      for (const table of [accountTable, letterTable, library]) {
        table.grantData(bundle.handler.function);
      }
      if (spec.bundle === "letters") {
        /* Presigned posts and gets carry the function's own permissions on uploads. */
        props.stateful.attachments.grantPrefix(bundle.handler.role, UPLOADS_PREFIX, [
          "s3:PutObject",
          "s3:GetObject",
          "s3:DeleteObject",
        ]);
        /* QR images go under public/qr/, which CloudFront serves at /media/qr/. */
        props.stateful.attachments.grantPrefix(bundle.handler.role, QR_PREFIX, ["s3:PutObject"]);
        created.letters = bundle;
      }
      if (spec.bundle === "safety") created.safety = bundle;
    }
    return created;
  }

  /**
   * Events and notification emails where the legacy tables exist, which the
   * consumer reads; the letters bundle publishes to the topic.
   */
  private addNotifications(
    props: AppStackProps,
    publishers: (ApiBundle | undefined)[],
  ): Function[] {
    const { Account: account, Document: letter } = props.stateful.legacy;
    if (account === undefined || letter === undefined) return [];
    const notifications = new Notifications(this, "Notifications", {
      stage: props.stage,
      tables: { account, letter, library: props.stateful.library },
      emailDomain: EMAIL_DOMAIN,
    });
    for (const bundle of publishers) {
      if (bundle !== undefined) notifications.connectPublisher(bundle.handler);
    }
    return [notifications.consumer];
  }

  /**
   * Public letters (docs/specs/03-backend.md section 2.12 rule 3) read the letter
   * tables, so the public bundle gets them where they exist: Test now, Prod after
   * the cutover. Until then the route answers 404.
   */
  private addPublicLetters(props: AppStackProps, bundle: ApiBundle): ApiBundle[] {
    const { Account: accountTable, Document: letterTable } = props.stateful.legacy;
    if (accountTable === undefined || letterTable === undefined) return [];
    const library = props.stateful.library;
    const fn = bundle.handler.function;
    fn.addEnvironment("ACCOUNT_TABLE", accountTable.tableName);
    fn.addEnvironment("LETTER_TABLE", letterTable.tableName);
    fn.addEnvironment("LIBRARY_TABLE", library.tableName);
    fn.addEnvironment("UPLOADS_BUCKET", props.stateful.attachments.bucketName);
    for (const table of [accountTable, letterTable, library]) table.grantData(fn);
    props.stateful.attachments.grantPrefix(bundle.handler.role, UPLOADS_PREFIX, ["s3:GetObject"]);
    return [bundle];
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
