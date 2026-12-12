#!/usr/bin/env node
/*
 * `npm run configure -- <flags>` changes blueprint.config.json and keeps the
 * files derived from it in step (.claude/settings.json). It is the one way to
 * rename the project, change the AWS profile or region, set the domain, or
 * drop a package, so those changes are deterministic and reviewable.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { isCommandFile } from "./check-aws-profile.mjs";
import { loadConfig, ROOT, validateConfig, writeConfig } from "./lib/config.mjs";
import { listRepoFiles } from "./lib/repo-files.mjs";

export const USAGE = `Usage: npm run configure -- [flags]

  --name <PascalCase>         Project name used in resource and stack names
  --slug <kebab-case>         Project slug used in package names and URLs
  --profile <name>            AWS CLI profile every command uses
  --agent-profile <name|none> AWS CLI profile for aws commands in agent sessions
  --region <region>           AWS region, default us-east-1
  --domain <name|none>        Registered domain (docs/runbooks/register-domain.md)
  --hosted-zone-id <id|none>  Route 53 hosted zone id for the domain
  --alert-email <email|none>  Address for budget and alarm notifications
  --repo <owner/name|none>    GitHub repository the pipeline builds
  --branch <name>             Branch the pipeline builds, default main
  --trigger-on-push <bool>    Start the pipeline on every push to the branch
  --budget <usd>              Monthly AWS budget in US dollars
  --remove-package <name>     Drop a package (delete its directory afterwards)
  --show                      Print the current config and change nothing`;

const NULLABLE = new Set(["none", "null", ""]);
const orNull = (value) => (NULLABLE.has(value) ? null : value);

/** Parses `--flag value` pairs; throws on an unknown flag or a missing value. */
export function parseArgs(argv) {
  const flags = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--show" || flag === "--help") {
      flags[flag.slice(2)] = true;
      continue;
    }
    if (!flag.startsWith("--")) throw new Error(`Unexpected argument '${flag}'.`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`${flag} needs a value.`);
    const key = flag.slice(2);
    if (key === "remove-package") {
      flags[key] = [...(flags[key] ?? []), value];
    } else {
      flags[key] = value;
    }
    index += 1;
  }
  return flags;
}

const SETTERS = {
  name: (config, value) => ({ ...config, projectName: value }),
  slug: (config, value) => ({ ...config, projectSlug: value }),
  profile: (config, value) => ({ ...config, aws: { ...config.aws, profile: value } }),
  "agent-profile": (config, value) => ({ ...config, aws: { ...config.aws, agentProfile: orNull(value) } }),
  region: (config, value) => ({ ...config, aws: { ...config.aws, region: value } }),
  domain: (config, value) => {
    const name = orNull(value);
    return { ...config, domain: { name, hostedZoneId: name === null ? null : config.domain.hostedZoneId } };
  },
  "hosted-zone-id": (config, value) => ({ ...config, domain: { ...config.domain, hostedZoneId: orNull(value) } }),
  "alert-email": (config, value) => ({ ...config, alertEmail: orNull(value) }),
  repo: (config, value) => ({ ...config, github: { ...config.github, repository: orNull(value) } }),
  branch: (config, value) => ({ ...config, github: { ...config.github, branch: value } }),
  "trigger-on-push": (config, value) => {
    if (value !== "true" && value !== "false") throw new Error("--trigger-on-push takes true or false.");
    return { ...config, pipeline: { ...config.pipeline, triggerOnPush: value === "true" } };
  },
  budget: (config, value) => ({ ...config, budget: { ...config.budget, monthlyUsd: Number(value) } }),
  "remove-package": (config, names) => {
    const missing = names.filter((name) => !config.packages.includes(name));
    if (missing.length > 0) throw new Error(`Not a configured package: ${missing.join(", ")}.`);
    return { ...config, packages: config.packages.filter((name) => !names.includes(name)) };
  },
};

/** Applies parsed flags to a config and returns the new config; throws when the result is invalid. */
export function applyFlags(config, flags) {
  let next = config;
  for (const [key, value] of Object.entries(flags)) {
    if (key === "show" || key === "help") continue;
    const setter = SETTERS[key];
    if (setter === undefined) throw new Error(`Unknown flag --${key}.\n\n${USAGE}`);
    next = setter(next, value);
  }
  const errors = validateConfig(next);
  if (errors.length > 0) throw new Error(`The change leaves the config invalid:\n  ${errors.join("\n  ")}`);
  return next;
}

/** The Claude Code settings with the session's AWS profile and region taken from the config. */
export function syncClaudeSettings(settings, config) {
  return {
    ...settings,
    env: {
      ...settings.env,
      AWS_PROFILE: config.aws.profile,
      AWS_REGION: config.aws.region,
      AWS_DEFAULT_REGION: config.aws.region,
    },
  };
}

/** The text with every `--profile <before>` (space or `=`) replaced by the new profile. */
export function rewriteProfile(text, before, after) {
  const escaped = before.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`(--profile[= ]+)${escaped}(?![A-Za-z0-9_-])`, "g"), `$1${after}`);
}

/** Rewrites the old profile in every command file; returns the paths it changed. */
export function rewriteCommandFiles(root, before, after) {
  const changed = [];
  for (const path of listRepoFiles(root).filter(isCommandFile)) {
    const text = readFileSync(join(root, path), "utf8");
    const next = rewriteProfile(text, before, after);
    if (next !== text) {
      writeFileSync(join(root, path), next);
      changed.push(path);
    }
  }
  return changed;
}

/** Lines telling the developer what to do after a change. */
export function followUps(before, after) {
  const notes = [];
  for (const name of before.packages.filter((item) => !after.packages.includes(item))) {
    notes.push(`Delete the ${name}/ directory: git rm -r ${name}`);
  }
  if (after.domain.name !== null && after.domain.hostedZoneId === null) {
    notes.push("Set --hosted-zone-id next; the CDK app needs both to attach the domain.");
  }
  if (before.aws.profile !== after.aws.profile) {
    notes.push(`Check the profile works: aws sts get-caller-identity --profile ${after.aws.profile}`);
  }
  return notes;
}

export function main(argv, root = ROOT, out = process.stdout) {
  const flags = parseArgs(argv);
  if (flags.help === true) {
    out.write(`${USAGE}\n`);
    return 0;
  }
  const before = loadConfig(root);
  if (flags.show === true || Object.keys(flags).length === 0) {
    out.write(`${JSON.stringify(before, null, 2)}\n`);
    return 0;
  }
  const after = applyFlags(before, flags);
  writeConfig(after, root);
  const settingsPath = join(root, ".claude", "settings.json");
  if (existsSync(settingsPath)) {
    const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
    writeFileSync(settingsPath, `${JSON.stringify(syncClaudeSettings(settings, after), null, 2)}\n`);
  }
  out.write("Updated blueprint.config.json\n");
  if (before.aws.profile !== after.aws.profile) {
    for (const path of rewriteCommandFiles(root, before.aws.profile, after.aws.profile)) out.write(`Updated the profile in ${path}\n`);
  }
  for (const note of followUps(before, after)) out.write(`Next: ${note}\n`);
  return 0;
}

/* node:coverage disable */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`configure: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
/* node:coverage enable */
