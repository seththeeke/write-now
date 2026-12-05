import { CloudFormationClient } from "@aws-sdk/client-cloudformation";
import { CloudFrontClient } from "@aws-sdk/client-cloudfront";
import { CodePipelineClient } from "@aws-sdk/client-codepipeline";
import { CognitoIdentityProviderClient } from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { LambdaClient } from "@aws-sdk/client-lambda";
import { S3Client } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { vi } from "vitest";
import type { CutoverContext, StepResult } from "../../../cutover/context";

/** Every SDK client mocked; reset with `resetMocks` before each test. */
export const mocks = {
  dynamodb: mockClient(DynamoDBClient),
  s3: mockClient(S3Client),
  cloudformation: mockClient(CloudFormationClient),
  cloudfront: mockClient(CloudFrontClient),
  lambda: mockClient(LambdaClient),
  cognito: mockClient(CognitoIdentityProviderClient),
  codepipeline: mockClient(CodePipelineClient),
};

export function resetMocks(): void {
  for (const mock of Object.values(mocks)) mock.reset();
}

export interface FakeContext extends CutoverContext {
  files: Map<string, string>;
  steps: Map<string, StepResult>;
  lines: string[];
  confirmed: string[];
  run: ReturnType<typeof vi.fn<CutoverContext["run"]>>;
  fetch: ReturnType<typeof vi.fn<CutoverContext["fetch"]>>;
}

/** A context whose clients are the mocks, whose confirmation answers `answer`, and whose files live in a map. */
export function fakeContext(
  options: { answer?: boolean; files?: Record<string, string> } = {},
): FakeContext {
  const files = new Map(Object.entries(options.files ?? {}));
  const steps = new Map<string, StepResult>();
  const lines: string[] = [];
  const confirmed: string[] = [];
  return {
    clients: {
      dynamodb: new DynamoDBClient({}),
      s3: new S3Client({}),
      cloudformation: new CloudFormationClient({}),
      cloudfront: new CloudFrontClient({}),
      lambda: new LambdaClient({}),
      cognito: new CognitoIdentityProviderClient({}),
      codepipeline: new CodePipelineClient({}),
    },
    confirm: (step, changes) => {
      confirmed.push(step, ...changes);
      return Promise.resolve(options.answer ?? true);
    },
    log: (line) => {
      lines.push(line);
    },
    state: {
      completed: (step) => steps.get(step),
      record: (step, result) => {
        steps.set(step, result);
      },
    },
    run: vi.fn<CutoverContext["run"]>(() => Promise.resolve()),
    fetch: vi.fn<CutoverContext["fetch"]>(() => Promise.resolve({ status: 200 })),
    sleep: () => Promise.resolve(),
    now: () => new Date(Date.UTC(2026, 11, 20, 15)),
    readFile: (path) => files.get(path),
    writeFile: (path, contents) => {
      files.set(path, contents);
    },
    root: "/repo",
    profile: "writenow",
    files,
    steps,
    lines,
    confirmed,
  };
}
