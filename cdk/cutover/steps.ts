import type { CutoverContext, StepResult } from "./context";
import { exportCatalog } from "./steps/catalog";
import { backup, indexes, preflight } from "./steps/data";
import {
  deleteLegacyApi,
  deleteLegacyWeb,
  maintenance,
  retainPolicies,
} from "./steps/legacyStacks";
import {
  cutoverFlag,
  domain,
  importLegacy,
  migrateUsers,
  notifyUsers,
  verify,
} from "./steps/release";

type Step = (context: CutoverContext) => Promise<StepResult>;

/** The cutover steps in order (docs/specs/02-infrastructure.md section 7.1). */
export const STEPS: readonly (readonly [string, Step])[] = [
  ["preflight", preflight],
  ["backup", backup],
  ["indexes", indexes],
  ["maintenance", maintenance],
  ["export-catalog", exportCatalog],
  ["retain-policies", retainPolicies],
  ["delete-legacy-api", deleteLegacyApi],
  ["import", importLegacy],
  ["cutover-flag", cutoverFlag],
  ["delete-legacy-web", deleteLegacyWeb],
  ["domain", domain],
  ["migrate-users", migrateUsers],
  ["verify", verify],
  ["notify-users", notifyUsers],
];

/** Steps that read only, which run again every time. */
const READ_ONLY = new Set(["preflight", "verify"]);

/**
 * Runs one step by name. A completed step does nothing unless it reads only, and
 * a step whose predecessor has not completed refuses to start.
 */
export async function runStep(context: CutoverContext, name: string): Promise<StepResult> {
  const index = STEPS.findIndex(([step]) => step === name);
  const entry = STEPS[index];
  if (entry === undefined)
    throw new Error(`Unknown step ${name}. Steps: ${STEPS.map(([step]) => step).join(", ")}.`);
  const done = context.state.completed(name);
  if (done !== undefined && !READ_ONLY.has(name)) {
    context.log(`${name} already completed; nothing to do.`);
    return done;
  }
  const previous = STEPS[index - 1]?.[0];
  if (previous !== undefined && context.state.completed(previous) === undefined) {
    throw new Error(`Run ${previous} first.`);
  }
  const result = await entry[1](context);
  context.state.record(name, result);
  context.log(`${name} completed.`);
  return result;
}
