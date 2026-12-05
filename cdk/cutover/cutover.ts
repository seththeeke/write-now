import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { CloudFormationClient } from "@aws-sdk/client-cloudformation";
import { CloudFrontClient } from "@aws-sdk/client-cloudfront";
import { CodePipelineClient } from "@aws-sdk/client-codepipeline";
import { CognitoIdentityProviderClient } from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { LambdaClient } from "@aws-sdk/client-lambda";
import { S3Client } from "@aws-sdk/client-s3";
import { CONFIG } from "../lib/config";
import type { CutoverContext, StateStore, StepResult } from "./context";
import { runStep, STEPS } from "./steps";

/** The step results, kept in the git-ignored `cdk/cutover/state.json`. */
export function fileState(path: string): StateStore {
  const read = (): Record<string, StepResult> =>
    existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Record<string, StepResult>) : {};
  return {
    completed: (step) => read()[step],
    record: (step, result) => {
      writeFileSync(
        path,
        `${JSON.stringify({ ...read(), [step]: { ...result, completedAt: new Date().toISOString() } }, null, 2)}\n`,
      );
    },
  };
}

/** Asks one question on the terminal. */
export async function askTerminal(
  question: string,
  input: NodeJS.ReadableStream = process.stdin,
  output: NodeJS.WritableStream = process.stdout,
): Promise<string> {
  const prompt = createInterface({ input, output });
  try {
    return await prompt.question(question);
  } finally {
    prompt.close();
  }
}

/** The real context: AWS clients with the project profile, typed confirmation on the terminal. */
export function liveContext(
  root: string,
  io: {
    ask?: (question: string) => Promise<string>;
    fetchFn?: (url: string, init: RequestInit) => Promise<{ status: number }>;
  } = {},
): CutoverContext {
  const ask = io.ask ?? askTerminal;
  const fetchFn = io.fetchFn ?? fetch;
  const settings = { region: CONFIG.aws.region, profile: CONFIG.aws.profile };
  return {
    clients: {
      dynamodb: new DynamoDBClient(settings),
      s3: new S3Client(settings),
      cloudformation: new CloudFormationClient(settings),
      cloudfront: new CloudFrontClient(settings),
      lambda: new LambdaClient(settings),
      cognito: new CognitoIdentityProviderClient(settings),
      codepipeline: new CodePipelineClient(settings),
    },
    async confirm(step, changes) {
      process.stdout.write(
        `\n${step} will:\n${changes.map((change) => `  - ${change}`).join("\n")}\n`,
      );
      const answer = await ask(`Type ${step} to continue: `);
      return answer.trim() === step;
    },
    log: (line) => {
      process.stdout.write(`${line}\n`);
    },
    state: fileState(join(root, "cdk/cutover/state.json")),
    run: (command, args, options = {}) =>
      new Promise((done, fail) => {
        const child = spawn(command, args, {
          cwd: join(root, options.cwd ?? ""),
          env: { ...process.env, AWS_PROFILE: CONFIG.aws.profile, ...options.env },
          stdio: "inherit",
        });
        child.on("exit", (code) => {
          if (code === 0) done();
          else fail(new Error(`${command} ${args.join(" ")} exited ${String(code)}.`));
        });
      }),
    fetch: async (url) => ({ status: (await fetchFn(url, { redirect: "follow" })).status }),
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    now: () => new Date(),
    readFile: (path) =>
      existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : undefined,
    writeFile: (path, contents) => {
      writeFileSync(join(root, path), contents);
    },
    root,
    profile: CONFIG.aws.profile,
  };
}

/** `npm run cutover -- <step>` in `cdk/`. */
export async function main(argv: readonly string[], context: CutoverContext): Promise<number> {
  const step = argv[0];
  if (step === undefined) {
    context.log(
      `Usage: npm run cutover -- <step>\nSteps: ${STEPS.map(([name]) => name).join(", ")}`,
    );
    return 2;
  }
  try {
    await runStep(context, step);
    return 0;
  } catch (error: unknown) {
    context.log((error as Error).message);
    return 1;
  }
}

/** Runs the step named on the command line with the live context. */
export function start(argv: readonly string[] = process.argv): Promise<number> {
  return main(argv.slice(2), liveContext(resolve(dirname(import.meta.filename), "../..")));
}

/* The entry point, when run as `npm run cutover -- <step>`. */
if (process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  process.exitCode = await start();
}
