import { Validations } from "aws-cdk-lib";
import { AwsSolutionsChecks } from "cdk-nag";
import type { IConstruct } from "constructs";

/**
 * Registers cdk-nag AwsSolutionsChecks as a validation plugin on the app, so
 * synth fails on any unacknowledged finding (docs/standards/aws.md section 14).
 */
export function applyNag(app: IConstruct): void {
  Validations.of(app).addPlugins(new AwsSolutionsChecks(app, { verbose: true }));
}

export interface Acknowledgment {
  /** A rule id, or a granular finding id such as `AwsSolutions-IAM5[Action::s3:List*]`. */
  id: string;
  reason: string;
}

/**
 * Acknowledges findings on one construct and its children. Every
 * acknowledgment carries a reason specific to the resource (cdk/README.md section 2 rule 8).
 */
export function acknowledge(construct: IConstruct, findings: readonly Acknowledgment[]): void {
  for (const finding of findings) {
    if (finding.reason.trim().length < 20) {
      throw new Error(`Acknowledgment of ${finding.id} needs a specific reason.`);
    }
    Validations.of(construct).acknowledge({ id: finding.id, reason: finding.reason });
  }
}

/** The rule names of every unacknowledged finding under `scope`, for tests. */
export function findings(scope: IConstruct): string[] {
  return new AwsSolutionsChecks(scope)
    .validateScope(scope)
    .violations.map((violation) => violation.ruleName);
}
