import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { accountsRoutes } from "../../../backend/src/controller/web-api/accounts/accountsRoutes";
import { lettersRoutes } from "../../../backend/src/controller/web-api/letters/lettersRoutes";
import { safetyRoutes } from "../../../backend/src/controller/web-api/safety/safetyRoutes";
import { schedulesRoutes } from "../../../backend/src/controller/web-api/schedules/schedulesRoutes";
import { healthRoutes } from "../../../backend/src/controller/web-api/health/healthRoutes";
import { publicRoutes } from "../../../backend/src/controller/web-api/public/publicRoutes";
import {
  CONFIG,
  domainNames,
  EMAIL_DOMAIN,
  isProd,
  stageValue,
  SYSTEM_ACCOUNT_IDS,
  type StageName,
} from "../config";
import { catalogVersion, STATIONERY_ASSETS_DIR } from "../paths";
import { ApiBundle, type ApiBundleProps } from "../constructs/ApiBundle";
import type { Function } from "../constructs/Function";
import { Notifications } from "../constructs/Notifications";
import { grantSendEmail, ScheduledJob } from "../constructs/ScheduledJob";
import { ScheduledShares } from "../constructs/ScheduledShares";
import { grantDetectText } from "../constructs/Textract";
import { UserMigration } from "../constructs/UserMigration";
import type { Table } from "../constructs/Table";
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
import { SupportMailForwarder } from "../constructs/SupportMailForwarder";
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
interface StageTables {
  account: Table;
  letter: Table;
  scheduledShare: Table;
  library: Table;
}

interface AccountBundles {
  accounts?: ApiBundle;
  migration?: Function;
  letters?: ApiBundle;
  safety?: ApiBundle;
  schedules?: ApiBundle;
  scheduledShare?: Function;
}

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
    this.addStatistics(props, publicBundle);
    const bundles = this.addAccountBundles(props, http);
    /* Letters publish shares and opens, safety reports, scheduled shares their shares. */
    const notifications = this.addNotifications(props, [
      bundles.letters?.handler,
      bundles.safety?.handler,
      bundles.scheduledShare,
      bundles.migration,
    ]);
    const sitePages = [
      ...this.addPublicLetters(props, publicBundle),
      bundles.accounts?.handler,
      bundles.letters?.handler,
      bundles.schedules?.handler,
      bundles.scheduledShare,
      ...notifications,
    ].flatMap((fn) => (fn === undefined ? [] : [fn]));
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
    this.addSupportMail(props);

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

  /** The legacy-shaped tables and the Library, where the stage has them (Test now, Prod after the cutover). */
  private tablesOf(props: AppStackProps): StageTables | undefined {
    const {
      Account: account,
      Document: letter,
      ScheduledShare: scheduledShare,
    } = props.stateful.legacy;
    if (account === undefined || letter === undefined || scheduledShare === undefined)
      return undefined;
    return { account, letter, scheduledShare, library: props.stateful.library };
  }

  /** The table names every bundle that reads letters finds in its environment, and their grants. */
  private useTables(fn: Function, tables: StageTables): void {
    fn.function.addEnvironment("ACCOUNT_TABLE", tables.account.tableName);
    fn.function.addEnvironment("LETTER_TABLE", tables.letter.tableName);
    fn.function.addEnvironment("LIBRARY_TABLE", tables.library.tableName);
    fn.function.addEnvironment("SCHEDULED_SHARE_TABLE", tables.scheduledShare.tableName);
    for (const table of [tables.account, tables.letter, tables.library, tables.scheduledShare]) {
      table.grantData(fn.function);
    }
  }

  /**
   * The accounts, letters, safety and schedules bundles and the scheduled-share
   * controller (docs/specs/03-backend.md section 5). They read the legacy-shaped
   * tables, which Prod holds only after the cutover imports them, so Prod creates
   * them then (docs/specs/02-infrastructure.md section 7.1).
   */
  private addAccountBundles(props: AppStackProps, http: HttpApi): AccountBundles {
    const tables = this.tablesOf(props);
    if (tables === undefined) return {};
    const attachments = props.stateful.attachments;
    const bundle = (
      id: string,
      name: string,
      description: string,
      routes: ApiBundleProps["routes"],
    ): ApiBundle => {
      const created = new ApiBundle(this, id, {
        stage: props.stage,
        api: http.api,
        bundle: name,
        name: id,
        description,
        routes,
        ...(http.authorizer === undefined ? {} : { authorizer: http.authorizer }),
        environment: { WRITENOW_SYSTEM_ACCOUNT_ID: SYSTEM_ACCOUNT_IDS[props.stage] },
      });
      this.useTables(created.handler, tables);
      return created;
    };
    const accounts = bundle("Accounts", "accounts", "GET, PATCH and DELETE /v1/me", accountsRoutes);
    const letters = bundle("Letters", "letters", "Letters in the library", lettersRoutes);
    const safety = bundle("Safety", "safety", "Blocks and reports", safetyRoutes);
    const schedules = bundle("Schedules", "schedules", "Scheduled shares", schedulesRoutes);
    const scheduled = new ScheduledShares(this, "ScheduledShares", {
      stage: props.stage,
      environment: { WRITENOW_SYSTEM_ACCOUNT_ID: SYSTEM_ACCOUNT_IDS[props.stage] },
    });
    this.useTables(scheduled.controller, tables);
    for (const fn of [accounts.handler, letters.handler, schedules.handler, scheduled.controller]) {
      fn.function.addEnvironment("UPLOADS_BUCKET", attachments.bucketName);
    }
    /* Presigned posts and gets carry the function's own permissions on uploads. */
    attachments.grantPrefix(letters.handler.role, UPLOADS_PREFIX, [
      "s3:PutObject",
      "s3:GetObject",
      "s3:DeleteObject",
    ]);
    grantDetectText(letters.handler);
    /* QR images go under public/qr/, which CloudFront serves at /media/qr/. */
    for (const fn of [letters.handler, scheduled.controller])
      attachments.grantPrefix(fn.role, QR_PREFIX, ["s3:PutObject"]);
    scheduled.connect(schedules.handler, true);
    /* Deleting a letter cancels its schedule. */
    scheduled.connect(letters.handler, false);
    /* Deleting an account deletes its letters with their images and schedules, and its user. */
    scheduled.connect(accounts.handler, false);
    attachments.grantPrefix(accounts.handler.role, UPLOADS_PREFIX, ["s3:DeleteObject"]);
    const pool = props.stateful.userPool.pool;
    accounts.handler.function.addEnvironment("USER_POOL_ID", pool.userPoolId);
    pool.grant(accounts.handler.role, "cognito-idp:AdminDeleteUser");
    const migration = new UserMigration(this, "UserMigration", {
      stage: props.stage,
      pool,
      environment: {},
    });
    this.useTables(migration.job, tables);
    return {
      accounts,
      letters,
      safety,
      schedules,
      scheduledShare: scheduled.controller,
      migration: migration.job,
    };
  }

  /**
   * Statistics and the contact form (docs/specs/03-backend.md sections 2.10 and
   * 2.12): the public bundle reads the counters and writes rate counters in the
   * Library, which every stage has, and emails support; the weekly job emails the
   * counters to the alert address every Monday at 13:00 UTC.
   */
  private addStatistics(props: AppStackProps, publicBundle: ApiBundle): void {
    const library = props.stateful.library;
    publicBundle.handler.function.addEnvironment("LIBRARY_TABLE", library.tableName);
    library.grantData(publicBundle.handler.function);
    grantSendEmail(publicBundle.handler, EMAIL_DOMAIN);
    if (CONFIG.alertEmail === null) return;
    const weekly = new ScheduledJob(this, "WeeklyStats", {
      stage: props.stage,
      name: "WeeklyStats",
      entry: "controller/scheduled/weeklyStats/handler.ts",
      description: "Emails the week's statistics to the alert address",
      cron: { minute: "0", hour: "13", weekDay: "MON" },
      environment: { LIBRARY_TABLE: library.tableName, ALERT_EMAIL: CONFIG.alertEmail },
    });
    library.grantData(weekly.job.function);
    grantSendEmail(weekly.job, EMAIL_DOMAIN);
  }

  /**
   * Events and notification emails where the legacy tables exist, which the
   * consumer reads; the letters bundle publishes to the topic.
   */
  private addNotifications(props: AppStackProps, publishers: (Function | undefined)[]): Function[] {
    const tables = this.tablesOf(props);
    if (tables === undefined) return [];
    const notifications = new Notifications(this, "Notifications", {
      stage: props.stage,
      emailDomain: EMAIL_DOMAIN,
    });
    this.useTables(notifications.consumer, tables);
    for (const fn of publishers) {
      if (fn !== undefined) notifications.connectPublisher(fn);
    }
    return [notifications.consumer];
  }

  /**
   * Public letters (docs/specs/03-backend.md section 2.12 rule 3) read the letter
   * tables, so the public bundle gets them where they exist: Test now, Prod after
   * the cutover. Until then the route answers 404.
   */
  private addPublicLetters(props: AppStackProps, bundle: ApiBundle): Function[] {
    const tables = this.tablesOf(props);
    if (tables === undefined) return [];
    this.useTables(bundle.handler, tables);
    bundle.handler.function.addEnvironment("UPLOADS_BUCKET", props.stateful.attachments.bucketName);
    props.stateful.attachments.grantPrefix(bundle.handler.role, UPLOADS_PREFIX, ["s3:GetObject"]);
    return [bundle.handler];
  }

  /**
   * Readable support mail forwarding (docs/specs/11-support-mail-forwarding.md):
   * Prod only, because the account's one receipt rule set belongs to Prod, and only
   * when the config names the owner's address.
   */
  private addSupportMail(props: AppStackProps): void {
    if (!isProd(props.stage) || CONFIG.alertEmail === null) return;
    new SupportMailForwarder(this, "SupportMail", {
      stage: props.stage,
      emailDomain: EMAIL_DOMAIN,
      forwardTo: CONFIG.alertEmail,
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
