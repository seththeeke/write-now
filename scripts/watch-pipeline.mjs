#!/usr/bin/env node
/*
 * `node scripts/watch-pipeline.mjs [--until <Stage>] [--interval 30] [--timeout 60] [--execution <id>]`
 * follows the named execution, or else the newest, of the project's pipeline
 * (docs/playbooks/ship-and-verify.md). It prints every stage's status each
 * interval, exits 0 when the --until stage (or the whole execution)
 * succeeds, and 1 when a stage fails or the timeout passes. Read-only.
 */
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { loadConfig, ROOT } from "./lib/config.mjs";

const FAILED = new Set(["Failed", "Stopped", "Cancelled", "Superseded"]);

export function parseArgs(argv) {
  const options = { until: null, interval: 30, timeout: 60, execution: null };
  for (let index = 0; index < argv.length; index += 2) {
    const [flag, value] = [argv[index], argv[index + 1]];
    if (value === undefined) throw new Error(`${flag} needs a value.`);
    if (flag === "--until") options.until = value;
    else if (flag === "--interval") options.interval = Number(value);
    else if (flag === "--timeout") options.timeout = Number(value);
    else if (flag === "--execution") options.execution = value;
    else throw new Error(`Unknown option '${flag}'.`);
  }
  return options;
}

/** The newest execution: the in-progress one if any, else the latest. */
export function pickExecution(summaries) {
  const target = summaries.find((summary) => summary.status === "InProgress") ?? summaries[0];
  return target?.pipelineExecutionId ?? null;
}

/** One status line and the target execution's failed and succeeded stages. */
export function summarize(state, executionId) {
  const failed = [];
  const succeeded = [];
  const parts = (state.stageStates ?? []).map((stage) => {
    const latest = stage.latestExecution ?? {};
    const mine = latest.pipelineExecutionId === executionId;
    const status = latest.status ?? "Unknown";
    if (mine && FAILED.has(status)) failed.push(stage.stageName);
    if (mine && status === "Succeeded") succeeded.push(stage.stageName);
    return `${stage.stageName}=${status}${mine ? "*" : ""}`;
  });
  return { line: parts.join(" "), failed, succeeded };
}

/** "success", "failure" or "continue" for one poll. */
export function decide(summary, until, executionStatus) {
  if (summary.failed.length > 0 || FAILED.has(executionStatus)) return "failure";
  if (until !== null && summary.succeeded.includes(until)) return "success";
  if (executionStatus === "Succeeded") return "success";
  return "continue";
}

/* node:coverage disable */
const DEFAULT_DEPS = {
  root: ROOT,
  out: process.stdout,
  now: () => new Date(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  aws: (args, profile) => JSON.parse(execFileSync("aws", [...args, "--profile", profile, "--output", "json"], { encoding: "utf8" })),
};
/* node:coverage enable */

export async function main(argv, deps = {}) {
  const { root, out, now, sleep, aws } = { ...DEFAULT_DEPS, ...deps };
  const options = parseArgs(argv);
  const config = loadConfig(root);
  const name = config.projectName;
  const profile = config.aws.profile;
  const executionId = options.execution ?? pickExecution(
    aws(["codepipeline", "list-pipeline-executions", "--pipeline-name", name, "--max-items", "5"], profile).pipelineExecutionSummaries ?? [],
  );
  if (executionId === null) {
    out.write(`No executions of pipeline ${name}.\n`);
    return 1;
  }
  out.write(`Watching ${name} execution ${executionId} (* marks this execution)\n`);
  const deadline = now().getTime() + options.timeout * 60_000;
  while (now().getTime() < deadline) {
    const summary = summarize(aws(["codepipeline", "get-pipeline-state", "--name", name], profile), executionId);
    const execution = aws(["codepipeline", "get-pipeline-execution", "--pipeline-name", name, "--pipeline-execution-id", executionId], profile);
    const status = execution.pipelineExecution?.status ?? "Unknown";
    out.write(`[${now().toISOString().slice(11, 19)}] ${status} ${summary.line}\n`);
    const verdict = decide(summary, options.until, status);
    if (verdict !== "continue") {
      out.write(verdict === "success" ? "Pipeline reached its target.\n" : `Pipeline failed at: ${summary.failed.join(", ") || status}\n`);
      return verdict === "success" ? 0 : 1;
    }
    await sleep(options.interval * 1000);
  }
  out.write(`Timed out after ${options.timeout} minutes.\n`);
  return 1;
}

/* node:coverage disable */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).then(
    (code) => (process.exitCode = code),
    (error) => {
      process.stderr.write(`watch-pipeline: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    },
  );
}
/* node:coverage enable */
