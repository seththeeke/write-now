import { Duration, RemovalPolicy } from "aws-cdk-lib";
import { Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Architecture, LoggingFormat, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";
import { resourceName, stageValue, type StageName } from "../config";
import { acknowledge } from "../nag";
import { BACKEND_DIR, backendEntry } from "../paths";
import { Alarm, ALARM_PERIOD } from "./Alarm";

export interface FunctionProps {
  stage: StageName;
  /** Base name; the function is `<Project>-<base>-<Stage>`. */
  name: string;
  /** Handler file path under backend/src, exporting `handler`. */
  entry: string;
  description: string;
  environment?: Record<string, string>;
  memorySize?: number;
  timeout?: Duration;
}

/**
 * The project Lambda (docs/standards/aws.md section 6): NodejsFunction on Node.js
 * 22, arm64, minified ESM with source maps, an explicit 14 day log group, JSON
 * logging, a stage-suffixed name, the STAGE variable, and its own role whose
 * only grant is writing to its log group; bundles add the grants they need.
 */
export class Function extends Construct {
  readonly function: NodejsFunction;
  readonly logGroup: LogGroup;
  readonly role: Role;

  constructor(scope: Construct, id: string, props: FunctionProps) {
    super(scope, id);
    const functionName = resourceName(props.name, props.stage);
    const timeout = props.timeout ?? Duration.seconds(10);
    this.logGroup = new LogGroup(this, "Logs", {
      logGroupName: `/aws/lambda/${functionName}`,
      retention: RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY,
    });
    this.role = new Role(this, "Role", {
      roleName: resourceName(`${props.name}Fn`, props.stage),
      assumedBy: new ServicePrincipal("lambda.amazonaws.com"),
      description: `Runs ${functionName}`,
    });
    this.logGroup.grantWrite(this.role);
    this.function = new NodejsFunction(this, "Function", {
      role: this.role,
      functionName,
      description: props.description,
      entry: backendEntry(props.entry),
      handler: "handler",
      projectRoot: BACKEND_DIR,
      depsLockFilePath: `${BACKEND_DIR}/package-lock.json`,
      runtime: Runtime.NODEJS_22_X,
      architecture: Architecture.ARM_64,
      memorySize: props.memorySize ?? 256,
      timeout,
      loggingFormat: LoggingFormat.JSON,
      logGroup: this.logGroup,
      environment: {
        STAGE: stageValue(props.stage),
        NODE_OPTIONS: "--enable-source-maps",
        ...props.environment,
      },
      bundling: {
        format: OutputFormat.ESM,
        minify: true,
        sourceMap: true,
        target: "node22",
        mainFields: ["module", "main"],
        banner:
          "import { createRequire } from 'module';const require = createRequire(import.meta.url);",
      },
    });
    this.addAlarms(props, timeout);
    acknowledge(this.function, [
      {
        id: "AwsSolutions-L1",
        reason:
          "Node.js 22 is the project Lambda runtime (docs/standards/aws.md section 8), matching the local toolchain; it changes with that standard.",
      },
    ]);
  }

  /**
   * More than 3 errors in 5 minutes, and p95 duration above 80% of the timeout
   * for 15 minutes (docs/specs/02-infrastructure.md section 6).
   */
  private addAlarms(props: FunctionProps, timeout: Duration): void {
    new Alarm(this, "Errors", {
      stage: props.stage,
      name: `${props.name}Errors`,
      description: `${props.name} Lambda errors.`,
      metric: this.function.metricErrors({ period: ALARM_PERIOD, statistic: "Sum" }),
      threshold: 3,
    });
    new Alarm(this, "Duration", {
      stage: props.stage,
      name: `${props.name}Duration`,
      description: `${props.name} Lambda p95 duration near its timeout.`,
      metric: this.function.metricDuration({ period: ALARM_PERIOD, statistic: "p95" }),
      threshold: timeout.toMilliseconds() * 0.8,
      evaluationPeriods: 3,
    });
  }
}
