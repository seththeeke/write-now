import { ArnFormat, Stack, Validations } from "aws-cdk-lib";
import { BuildSpec, ComputeType, LinuxArmBuildImage } from "aws-cdk-lib/aws-codebuild";
import { PipelineNotificationEvents, PipelineType } from "aws-cdk-lib/aws-codepipeline";
import { PolicyStatement, Role } from "aws-cdk-lib/aws-iam";
import { Schedule, ScheduleExpression } from "aws-cdk-lib/aws-scheduler";
import { CodePipelineStartPipelineExecution } from "aws-cdk-lib/aws-scheduler-targets";
import type { ITopic } from "aws-cdk-lib/aws-sns";
import { StringParameter } from "aws-cdk-lib/aws-ssm";
import {
  CodeBuildStep,
  CodePipeline,
  CodePipelineSource,
  ShellStep,
  type IFileSetProducer,
} from "aws-cdk-lib/pipelines";
import { AwsSolutionsChecks } from "cdk-nag";
import { Construct } from "constructs";
import {
  CONFIG,
  resourceName,
  stackName,
  STAGES,
  type BlueprintConfig,
  type StageName,
} from "../config";
import { acknowledge } from "../nag";
import type { VerificationTargets } from "../stacks/StatefulStack";
import { WriteNowStage } from "../stage";

/** The CDK CLI the pipeline runs, matching cdk/package.json. */
export const CDK_CLI_VERSION = "2.1149.0";

/** The SSM parameter holding the CodeConnections ARN, so the repository holds no account ids. */
export const CONNECTION_PARAMETER = `/${CONFIG.projectSlug}/github-connection-arn`;

/**
 * Chromium's shared libraries from the Amazon Linux 2023 package manager,
 * because Playwright installs them itself only on Debian and Ubuntu.
 */
export const CHROMIUM_LIBRARIES =
  "dnf install -y -q nss atk at-spi2-atk cups-libs libdrm libxkbcommon libXcomposite libXdamage libXrandr mesa-libgbm pango alsa-lib";

/** Every repository gate, then synth with cdk-nag, from the repository root (docs/standards/aws.md section 10). */
export const SYNTH_COMMANDS = [
  "node scripts/run-packages.mjs ci",
  CHROMIUM_LIBRARIES,
  "(cd web-app && npx playwright install chromium)",
  "npm run lint",
  "npm test",
  "npm run build",
  "npm run test:functional",
  "cd cdk && npx cdk synth --quiet",
];

/**
 * The verification step's read-only grants: the app stack's outputs, the
 * stateful stack's resource list, and its named tables and buckets. Built from
 * physical names, because a pipeline stack cannot reference a stage's attributes.
 */
export function verificationStatements(
  pipelineStack: Stack,
  appStackName: string,
  targets: VerificationTargets,
): PolicyStatement[] {
  const stackArn = (name: string): string =>
    pipelineStack.formatArn({
      service: "cloudformation",
      resource: "stack",
      resourceName: `${name}/*`,
    });
  return [
    new PolicyStatement({
      actions: ["cloudformation:DescribeStacks"],
      resources: [stackArn(appStackName)],
    }),
    new PolicyStatement({
      actions: ["cloudformation:DescribeStackResources"],
      resources: [stackArn(targets.stackName)],
    }),
    new PolicyStatement({
      actions: ["dynamodb:DescribeTable"],
      resources: targets.tables.map((table) =>
        pipelineStack.formatArn({ service: "dynamodb", resource: "table", resourceName: table }),
      ),
    }),
    new PolicyStatement({
      actions: ["cloudwatch:DescribeAlarms"],
      resources: [
        pipelineStack.formatArn({
          service: "cloudwatch",
          resource: "alarm",
          resourceName: `${CONFIG.projectName}-*-${targets.stage}`,
          arnFormat: ArnFormat.COLON_RESOURCE_NAME,
        }),
      ],
    }),
    ...(targets.createsUsers
      ? [
          new PolicyStatement({
            actions: [
              "cognito-idp:AdminCreateUser",
              "cognito-idp:AdminSetUserPassword",
              "cognito-idp:AdminInitiateAuth",
              "cognito-idp:AdminDeleteUser",
            ],
            resources: [
              pipelineStack.formatArn({
                service: "cognito-idp",
                resource: "userpool",
                resourceName: "*",
              }),
            ],
          }),
          /*
           * The import tests make their own itest user Premium (docs/specs/03-backend.md
           * section 2.11 rule 4), finding the account by its Cognito sub.
           */
          new PolicyStatement({
            actions: ["dynamodb:UpdateItem"],
            resources: [
              pipelineStack.formatArn({
                service: "dynamodb",
                resource: "table",
                resourceName: resourceName("Account", targets.stage),
              }),
            ],
          }),
          new PolicyStatement({
            actions: ["dynamodb:Query"],
            resources: [
              pipelineStack.formatArn({
                service: "dynamodb",
                resource: "table",
                resourceName: `${resourceName("Account", targets.stage)}/index/AuthReferenceIndex`,
              }),
            ],
          }),
          /* The notifications test reads the sent marker its share left (docs/specs/03-backend.md section 2.6). */
          new PolicyStatement({
            actions: ["dynamodb:GetItem"],
            resources: [
              pipelineStack.formatArn({
                service: "dynamodb",
                resource: "table",
                resourceName: resourceName("Library", targets.stage),
              }),
            ],
          }),
        ]
      : []),
    new PolicyStatement({
      actions: ["s3:ListBucket"],
      resources: targets.buckets.map((bucket) => `arn:${pipelineStack.partition}:s3:::${bucket}`),
    }),
  ];
}

/** Integration tests against a deployed stage: the API suite, the browser suite with axe, then the stack outputs. */
export function verifyCommands(stage: StageName): string[] {
  return [
    "npm ci --prefix backend",
    "npm run test:integration --prefix backend",
    CHROMIUM_LIBRARIES,
    "npm ci --prefix web-app",
    "(cd web-app && npx playwright install chromium)",
    'SMOKE_BASE_URL="$WEB_URL" npm run test:integration --prefix web-app',
    "npm ci --prefix cdk",
    `STAGE=${stage} npm run test:integration --prefix cdk`,
  ];
}

/** The daily run, in place of push triggers (docs/specs/01-baseline-infra.md section 2.3 rule 6). */
export const DAILY_RUN = ScheduleExpression.cron({ minute: "0", hour: "10" });

export interface DeliveryPipelineProps {
  pipelineName: string;
  alerts: ITopic;
  webDistDir: string;
  /** The project config; blueprint.config.json unless a test passes another. */
  config?: BlueprintConfig;
}

/**
 * The self-mutating CDK Pipelines V2 pipeline: source from GitHub without push
 * triggers, synth with every gate, Test then Prod each followed by its
 * verification step, a daily schedule, and failure notifications.
 */
export class DeliveryPipeline extends Construct {
  readonly pipeline: CodePipeline;
  readonly stages: WriteNowStage[];

  constructor(scope: Construct, id: string, props: DeliveryPipelineProps) {
    super(scope, id);
    const config = props.config ?? CONFIG;
    const repository = config.github.repository;
    if (repository === null)
      throw new Error("blueprint.config.json github.repository is required.");
    const connectionArn = StringParameter.valueForStringParameter(this, CONNECTION_PARAMETER);
    this.pipeline = new CodePipeline(this, "Pipeline", {
      pipelineName: props.pipelineName,
      pipelineType: PipelineType.V2,
      selfMutation: true,
      crossAccountKeys: false,
      cliVersion: CDK_CLI_VERSION,
      useChangeSets: false,
      /* The casts bridge aws-cdk-lib's optional primaryOutput, which does not satisfy IFileSetProducer under exactOptionalPropertyTypes. */
      synth: new ShellStep("Synth", {
        input: CodePipelineSource.connection(repository, config.github.branch, {
          connectionArn,
          triggerOnPush: config.pipeline.triggerOnPush,
        }) as IFileSetProducer,
        commands: SYNTH_COMMANDS,
        primaryOutputDirectory: "cdk/cdk.out",
      }) as IFileSetProducer,
      codeBuildDefaults: {
        buildEnvironment: {
          buildImage: LinuxArmBuildImage.AMAZON_LINUX_2023_STANDARD_3_0,
          computeType: ComputeType.SMALL,
        },
        partialBuildSpec: BuildSpec.fromObject({
          phases: { install: { "runtime-versions": { nodejs: 22 } } },
        }),
      },
    });
    this.stages = STAGES.map((stage) => this.addStage(stage, props.webDistDir));
    this.pipeline.buildPipeline();
    /*
     * Connections created since the CodeConnections rename have codeconnections
     * ARNs, which need the codeconnections action; CDK grants only the older
     * codestar-connections name, and the first deploy failed on it.
     */
    const sourceRoles = this.pipeline.pipeline.node
      .findAll()
      .filter(
        (child): child is Role => child instanceof Role && child.node.path.includes("/Source/"),
      );
    for (const role of sourceRoles) {
      role.addToPrincipalPolicy(
        new PolicyStatement({
          actions: ["codeconnections:UseConnection"],
          resources: [connectionArn],
        }),
      );
    }

    const failures = this.pipeline.pipeline.notifyOn("PipelineFailed", props.alerts, {
      events: [PipelineNotificationEvents.PIPELINE_EXECUTION_FAILED],
      /* Named after the pipeline, so replacing the pipeline never collides with the old rule's name. */
      notificationRuleName: `${props.pipelineName}-PipelineFailed`,
    });
    /* The rule is rejected unless the topic policy granting CodeStar Notifications exists first. */
    failures.node.addDependency(props.alerts);

    new Schedule(this, "DailyRun", {
      scheduleName: `${props.pipelineName}-DailyPipelineRun`,
      description: "Runs the WriteNow pipeline daily at 10:00 UTC.",
      schedule: DAILY_RUN,
      target: new CodePipelineStartPipelineExecution(this.pipeline.pipeline),
    });
    this.acknowledgeGenerated();
  }

  private addStage(stage: StageName, webDistDir: string): WriteNowStage {
    const deployed = new WriteNowStage(this, stage, {
      stage,
      webDistDir,
      env: { region: Stack.of(this).region },
    });
    this.pipeline.addStage(deployed, {
      post: [
        new CodeBuildStep(`Verify${stage}`, {
          envFromCfnOutputs: {
            API_URL: deployed.app.apiUrlOutput,
            WEB_URL: deployed.app.webUrlOutput,
            USER_POOL_ID: deployed.stateful.userPoolIdOutput,
            ...(deployed.stateful.itestClientIdOutput === undefined
              ? {}
              : { ITEST_CLIENT_ID: deployed.stateful.itestClientIdOutput }),
          },
          env: { INTEGRATION_SCOPE: stage === "Test" ? "stage" : "readonly" },
          rolePolicyStatements: verificationStatements(
            Stack.of(this),
            stackName("App", stage),
            deployed.stateful.verificationTargets(),
          ),
          commands: verifyCommands(stage),
        }),
      ],
    });
    return deployed;
  }

  /**
   * CDK Pipelines generates its roles, projects and artifact bucket; their
   * findings are acknowledged on the pipeline construct only.
   */
  private acknowledgeGenerated(): void {
    acknowledge(this.pipeline, [
      {
        id: "AwsSolutions-S1",
        reason:
          "The pipeline artifact bucket holds build outputs only; access logs add cost without operational value.",
      },
      {
        id: "AwsSolutions-CB4",
        reason:
          "CodeBuild output is encrypted with the artifact bucket's S3 managed key; a customer key adds a fixed monthly cost.",
      },
    ]);
    const wildcards = new AwsSolutionsChecks(this.pipeline)
      .validateScope(this.pipeline)
      .violations.map((violation) => violation.ruleName)
      .filter((rule) => rule.startsWith("AwsSolutions-IAM5["));
    for (const id of wildcards) {
      Validations.of(this.pipeline).acknowledge({
        id,
        reason:
          "CDK Pipelines generates the CodeBuild, CodePipeline and self-mutation roles with wildcards scoped to its own artifact bucket, log groups, report groups and the CDK bootstrap roles.",
      });
    }
  }
}
