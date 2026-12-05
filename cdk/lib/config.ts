import { readFileSync } from "node:fs";
import { z } from "zod";
import { PROD_CUTOVER_COMPLETE } from "./cutover";

/**
 * blueprint.config.json, parsed with a schema mirroring scripts/lib/config.mjs so
 * a bad config fails synth (docs/standards/aws.md section 2).
 */
export const BlueprintConfigSchema = z.object({
  projectName: z.string().regex(/^[A-Z][A-Za-z0-9]{1,30}$/),
  projectSlug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/),
  aws: z.object({ profile: z.string().min(1), region: z.string().min(1) }),
  domain: z.object({ name: z.string().nullable(), hostedZoneId: z.string().nullable() }),
  alertEmail: z.email().nullable(),
  github: z.object({ repository: z.string().nullable(), branch: z.string().min(1) }),
  pipeline: z.object({ triggerOnPush: z.boolean() }),
  budget: z.object({ monthlyUsd: z.number().positive() }),
  packages: z.array(z.string()),
});
export type BlueprintConfig = z.infer<typeof BlueprintConfigSchema>;

export function readConfig(
  url: URL = new URL("../../blueprint.config.json", import.meta.url),
): BlueprintConfig {
  return BlueprintConfigSchema.parse(JSON.parse(readFileSync(url, "utf8")));
}

export const CONFIG = readConfig();

export const STAGES = ["Test", "Prod"] as const;
export type StageName = (typeof STAGES)[number];

export const resourceName = (
  base: string,
  stage: StageName,
  config: BlueprintConfig = CONFIG,
): string => `${config.projectName}-${base}-${stage}`;

export const stackName = (
  kind: "Stateful" | "App",
  stage: StageName,
  config: BlueprintConfig = CONFIG,
): string => `${config.projectName}${kind}-${stage}`;

/**
 * Global bucket names: `<slug>-<base>-<stage>-<account>`, lowercase (docs/standards/aws.md
 * section 7). The account is appended unchanged, because it is a token until deploy.
 */
export const bucketName = (
  base: string,
  stage: StageName,
  account: string,
  config: BlueprintConfig = CONFIG,
): string => `${`${config.projectSlug}-${base}-${stage}`.toLowerCase()}-${account}`;

export const isProd = (stage: StageName): boolean => stage === "Prod";

/** The stage value the backend and web app read: `TEST` or `PROD`. */
export const stageValue = (stage: StageName): "TEST" | "PROD" => (isProd(stage) ? "PROD" : "TEST");

/**
 * Site and API host names for a stage, or null without a domain
 * (docs/standards/aws.md section 12). Prod has none until the cutover frees
 * writenow.social from the legacy stack (docs/specs/01-baseline-infra.md section 2.1).
 */
export function domainNames(
  stage: StageName,
  config: BlueprintConfig = CONFIG,
  prodCutoverComplete: boolean = PROD_CUTOVER_COMPLETE,
): { site: string; api: string; hostedZoneId: string; zoneName: string } | null {
  const name = config.domain.name;
  const hostedZoneId = config.domain.hostedZoneId;
  if (name === null || hostedZoneId === null) return null;
  if (isProd(stage)) {
    return prodCutoverComplete
      ? { site: name, api: `api.${name}`, hostedZoneId, zoneName: name }
      : null;
  }
  return { site: `test.${name}`, api: `api.test.${name}`, hostedZoneId, zoneName: name };
}

/**
 * The SES-verified domain identity every stage sends email from
 * (docs/specs/02-infrastructure.md section 2.4); it exists before the custom
 * domain is attached to Prod, so it does not follow the stage's domain.
 */
export const EMAIL_DOMAIN = "writenow.social";

/**
 * The account welcome letters come from (docs/specs/03-backend.md section 2.1
 * rule 2): in Prod the legacy WriteNow account, so existing welcome letters and
 * new ones share an author; in Test a fixed id matching the local seeds.
 */
export const SYSTEM_ACCOUNT_IDS: Readonly<Record<StageName, string>> = {
  Test: "00000000-0000-4000-8000-000000000000",
  Prod: "2f65c45b-b221-4ccc-93a0-5cfa8f243f57",
};
