/*
 * Loads and validates blueprint.config.json, the one file that names the
 * project, its AWS profile and region, its domain and its packages. Every
 * script, guard and the CDK app read it (docs/standards/aws.md section 2).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
export const CONFIG_FILE = "blueprint.config.json";

/** Packages the blueprint documents, in the order root scripts run them. */
export const KNOWN_PACKAGES = ["backend", "web-app", "cdk", "mobile-app"];

const PATTERNS = {
  projectName: /^[A-Z][A-Za-z0-9]{1,30}$/,
  projectSlug: /^[a-z][a-z0-9-]{1,30}$/,
  profile: /^[A-Za-z0-9_-]{1,64}$/,
  region: /^[a-z]{2}(-gov)?-[a-z]+-\d$/,
  domain: /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
  hostedZoneId: /^Z[A-Z0-9]{5,32}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  repository: /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/,
  packageName: /^[a-z][a-z0-9-]{1,30}$/,
};

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** Returns every problem with a parsed config; an empty list means it is valid. */
export function validateConfig(config) {
  const errors = [];
  const check = (ok, message) => {
    if (!ok) errors.push(message);
  };
  if (!isObject(config)) return ["The config must be a JSON object."];
  check(PATTERNS.projectName.test(String(config.projectName)), "projectName must be PascalCase letters and digits, for example Acme.");
  check(PATTERNS.projectSlug.test(String(config.projectSlug)), "projectSlug must be lowercase kebab case, for example acme.");
  const aws = isObject(config.aws) ? config.aws : {};
  check(PATTERNS.profile.test(String(aws.profile)), "aws.profile must be a named AWS CLI profile.");
  check(PATTERNS.region.test(String(aws.region)), "aws.region must be an AWS region such as us-east-1.");
  check(
    aws.agentProfile === undefined || aws.agentProfile === null || PATTERNS.profile.test(String(aws.agentProfile)),
    "aws.agentProfile must be null or a named AWS CLI profile.",
  );
  const domain = isObject(config.domain) ? config.domain : null;
  check(domain !== null, "domain must be an object with name and hostedZoneId (both may be null).");
  if (domain !== null) {
    check(domain.name === null || PATTERNS.domain.test(String(domain.name)), "domain.name must be null or a lowercase domain such as example.com.");
    check(
      domain.hostedZoneId === null || PATTERNS.hostedZoneId.test(String(domain.hostedZoneId)),
      "domain.hostedZoneId must be null or a Route 53 hosted zone id such as Z0123456789ABC.",
    );
    check(!(domain.name === null && domain.hostedZoneId !== null), "domain.hostedZoneId requires domain.name.");
  }
  check(config.alertEmail === null || PATTERNS.email.test(String(config.alertEmail)), "alertEmail must be null or an email address.");
  const github = isObject(config.github) ? config.github : {};
  check(github.repository === null || PATTERNS.repository.test(String(github.repository)), "github.repository must be null or owner/name.");
  check(typeof github.branch === "string" && github.branch.length > 0, "github.branch must be a branch name.");
  const pipeline = isObject(config.pipeline) ? config.pipeline : {};
  check(typeof pipeline.triggerOnPush === "boolean", "pipeline.triggerOnPush must be true or false.");
  const budget = isObject(config.budget) ? config.budget : {};
  check(typeof budget.monthlyUsd === "number" && budget.monthlyUsd > 0, "budget.monthlyUsd must be a positive number.");
  const packages = Array.isArray(config.packages) ? config.packages : null;
  check(packages !== null, "packages must be a list of top-level package directories.");
  if (packages !== null) {
    for (const name of packages) check(PATTERNS.packageName.test(String(name)), `Package '${String(name)}' must be lowercase kebab case.`);
    check(new Set(packages).size === packages.length, "packages must not repeat a name.");
  }
  return errors;
}

/** Reads and validates the config; throws with every problem listed. */
export function loadConfig(root = ROOT) {
  const config = JSON.parse(readFileSync(join(root, CONFIG_FILE), "utf8"));
  const errors = validateConfig(config);
  if (errors.length > 0) throw new Error(`${CONFIG_FILE} is invalid:\n  ${errors.join("\n  ")}`);
  return config;
}

export function writeConfig(config, root = ROOT) {
  writeFileSync(join(root, CONFIG_FILE), `${JSON.stringify(config, null, 2)}\n`);
}

/** The configured packages in run order: known packages first, then any others as listed. */
export function orderedPackages(config) {
  const known = KNOWN_PACKAGES.filter((name) => config.packages.includes(name));
  return [...known, ...config.packages.filter((name) => !KNOWN_PACKAGES.includes(name))];
}
