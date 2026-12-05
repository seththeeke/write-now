import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { acknowledge } from "../nag";
import type { Function } from "./Function";

/** Lets a function read text from images it sends as bytes (docs/specs/03-backend.md section 2.11 rule 4). */
export function grantDetectText(fn: Function): void {
  fn.role.addToPrincipalPolicy(
    new PolicyStatement({ actions: ["textract:DetectDocumentText"], resources: ["*"] }),
  );
  acknowledge(fn.role, [
    {
      id: "AwsSolutions-IAM5",
      reason: "Textract DetectDocumentText has no resource to name; the image travels as bytes.",
    },
  ]);
}
