import type { CloudFormationClient } from "@aws-sdk/client-cloudformation";
import type { CloudFrontClient } from "@aws-sdk/client-cloudfront";
import type { CodePipelineClient } from "@aws-sdk/client-codepipeline";
import type { CognitoIdentityProviderClient } from "@aws-sdk/client-cognito-identity-provider";
import type { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import type { LambdaClient } from "@aws-sdk/client-lambda";
import type { S3Client } from "@aws-sdk/client-s3";

type Sender = Pick<DynamoDBClient, "send">;

/** The AWS clients the steps call, each with the project profile in the real run. */
export interface CutoverClients {
  dynamodb: Sender;
  s3: Pick<S3Client, "send">;
  cloudformation: Pick<CloudFormationClient, "send">;
  cloudfront: Pick<CloudFrontClient, "send">;
  lambda: Pick<LambdaClient, "send">;
  cognito: Pick<CognitoIdentityProviderClient, "send">;
  codepipeline: Pick<CodePipelineClient, "send">;
}

/** What a step records in `state.json` when it completes, so running it again does nothing. */
export type StepResult = Record<string, unknown>;

export interface StateStore {
  completed(step: string): StepResult | undefined;
  record(step: string, result: StepResult): void;
}

/**
 * Everything a step touches, injected so unit tests replace each one
 * (docs/specs/02-infrastructure.md section 7.1).
 */
export interface CutoverContext {
  clients: CutoverClients;
  /** Prints what the step will change and resolves true only when the owner types the step name. */
  confirm(step: string, changes: readonly string[]): Promise<boolean>;
  log(line: string): void;
  state: StateStore;
  /** Runs a command in the repository and rejects when it exits non-zero. */
  run(
    command: string,
    args: readonly string[],
    options?: { cwd?: string; env?: Record<string, string> },
  ): Promise<void>;
  fetch(url: string): Promise<{ status: number }>;
  sleep(ms: number): Promise<void>;
  now(): Date;
  readFile(path: string): string | undefined;
  writeFile(path: string, contents: string): void;
  /** The repository root, which file paths are relative to. */
  root: string;
  profile: string;
}

export class StepRefused extends Error {
  override readonly name = "StepRefused";
}

/** Asks for the owner's typed confirmation, and stops the step without it. */
export async function confirmOrStop(
  context: CutoverContext,
  step: string,
  changes: readonly string[],
): Promise<void> {
  if (!(await context.confirm(step, changes)))
    throw new StepRefused(`${step} was not confirmed; nothing changed.`);
}

/** Polls until `done` holds, at most `attempts` times, `everyMs` apart. */
export async function waitFor(
  context: CutoverContext,
  what: string,
  done: () => Promise<boolean>,
  attempts = 360,
  everyMs = 10_000,
): Promise<void> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await done()) return;
    await context.sleep(everyMs);
  }
  throw new Error(`Timed out waiting for ${what}.`);
}
