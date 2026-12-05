import { Stage, type StageProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { CONFIG, stackName, type domainNames, type StageName } from "./config";
import { WEB_DIST_DIR } from "./paths";
import { AppStack } from "./stacks/AppStack";
import { StatefulStack } from "./stacks/StatefulStack";
import { PROD_CUTOVER_COMPLETE } from "./cutover";
import type { LegacyMode } from "./legacyResources";

export interface WriteNowStageProps extends StageProps {
  stage: StageName;
  webDistDir?: string;
  domain?: ReturnType<typeof domainNames>;
}

/** The web build a stage publishes: the given directory, or web-app/dist. */
export const webDistDirFor = (webDistDir: string | undefined): string => webDistDir ?? WEB_DIST_DIR;

/**
 * Prod's legacy mode: `import` with context `importLegacy=true`, `owned` once the
 * cutover flag is set, and `absent` before (docs/specs/02-infrastructure.md section 7.1).
 */
export function prodLegacyMode(
  scope: Construct,
  cutoverComplete: boolean = PROD_CUTOVER_COMPLETE,
): LegacyMode {
  if (String(scope.node.tryGetContext("importLegacy")) === "true") return "import";
  return cutoverComplete ? "owned" : "absent";
}

/** One stage of WriteNow: its stateful stack, then its app stack, tagged Project and Stage. */
export class WriteNowStage extends Stage {
  readonly stateful: StatefulStack;
  readonly app: AppStack;

  constructor(scope: Construct, id: string, props: WriteNowStageProps) {
    super(scope, id, props);
    const tags = { Project: CONFIG.projectName, Stage: props.stage };
    this.stateful = new StatefulStack(this, "Stateful", {
      stackName: stackName("Stateful", props.stage),
      tags,
      stage: props.stage,
      prodLegacy: prodLegacyMode(this),
    });
    this.app = new AppStack(this, "App", {
      stackName: stackName("App", props.stage),
      tags,
      stage: props.stage,
      stateful: this.stateful,
      webDistDir: webDistDirFor(props.webDistDir),
      ...(props.domain === undefined ? {} : { domain: props.domain }),
    });
  }
}
