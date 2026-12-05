# cdk

Status: Package standard. Created by legs `SK-3` and `SK-4` (`docs/playbooks/walking-skeleton.md`).

All AWS infrastructure, in TypeScript CDK. The rules for what gets built are in `docs/standards/aws.md`; this file defines the package.

## 1. Layout

```
cdk/
  package.json  package-lock.json  tsconfig.json  cdk.json
  eslint.config.js  eslint.boundaries.js  vitest.config.ts  vitest.functional.config.ts
  bin/app.ts               the app: the pipeline stack, which holds the Test and Prod stages
  assets/stationery/       stationery images by catalog key, uploaded to each stage's stationery bucket
  lib/
    config.ts              reads ../blueprint.config.json; STAGES, resourceName(), stackName(), isProd(), domainNames()
    paths.ts               BACKEND_DIR, WEB_DIST_DIR
    stage.ts               <ProjectName>Stage: the stateful and app stacks for one stage
    stacks/                PipelineStack.ts, StatefulStack.ts, AppStack.ts
    constructs/            one construct per resource type (docs/standards/aws.md section 6)
    nag.ts                 cdk-nag wiring and the acknowledgment helper
  cutover/                 the Prod cutover: `npm run cutover -- <step>` (cutover.ts, steps/), import-mapping.json, maintenance.html; state.json is git-ignored
  tests/
    unit/                  mirrors lib/; fine-grained assertions
    functional/            synth.test.ts: the whole app with cdk-nag
```

## 2. Rules

1. Stacks build resources only through `lib/constructs/`. `@typescript-eslint/no-restricted-imports` bans value imports of `aws-cdk-lib/aws-*` modules in `lib/stacks/**` (type imports stay allowed).
2. Every named resource uses `resourceName()`; every stack uses `stackName()`.
3. API routes come from the backend route lists, imported from `../backend/src/controller/web-api/<bundle>/<bundle>Routes.ts`. Nothing else in `backend/` is imported.
4. Lambda entries are paths under `BACKEND_DIR`; `NodejsFunction` bundles them at synth time.
5. The app stack publishes `web-app/dist`, so the pipeline builds the web app before synth.
6. Optional infrastructure follows the config: with `domain.name` and `domain.hostedZoneId` set, the stage adds its domains (`docs/standards/aws.md` section 12); with `alertEmail` set, the alert topic gets its email subscription.
7. Tests use fine-grained assertions (`hasResourceProperties`, `resourceCountIs`), one case per branch of every conditional (Test against Prod, with and without a domain). No snapshots.
8. cdk-nag runs on every synth. A suppression carries a reason specific to the resource.
9. The package's own CDK CLI runs every command (`npx cdk` from `cdk/`), always with `--profile`.

## 3. Commands

| Command | Does |
|---|---|
| `npm run build` | `tsc --noEmit` |
| `npm run lint` | `eslint . --max-warnings 0 && prettier --check .` |
| `npm test` / `npm run test:coverage` | Unit tier; coverage fails when any file is under 90% |
| `npm run test:functional` | Synthesizes the whole app with cdk-nag; needs no AWS credentials |
| `npm run test:integration` | Reads each stage's stack outputs and checks the site and API answer; read-only |
| `npm run synth` | `cdk synth --quiet --profile <profile>`; read-only |
| `npm run diff` | `cdk diff --profile <profile>`; read-only |
| `npm run deploy` | `cdk deploy --profile <profile>`; mutating, needs confirmation every run |

`npm run configure -- --profile <name>` rewrites the profile in these scripts, and in every other npm script, shell script and Makefile, so they stay in step with the config. `npm run check` fails on any command that names another profile.

## 4. Setup

Dependencies: `aws-cdk-lib`, `constructs`, `cdk-nag`; dev dependencies `aws-cdk` (the CLI), `typescript`, `tsx`, `vitest`, `@vitest/coverage-v8`, `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `prettier`, `@types/node`. All pinned exactly.

`cdk.json` sets `"app": "npx tsx bin/app.ts"` and the current recommended feature flags from `cdk init`.

`lib/config.ts`:

```ts
import { readFileSync } from "node:fs";

const raw: unknown = JSON.parse(readFileSync(new URL("../../blueprint.config.json", import.meta.url), "utf8"));
/* Parsed with a zod schema mirroring scripts/lib/config.mjs, so a bad config fails synth. */
export const CONFIG = BlueprintConfigSchema.parse(raw);

export const STAGES = ["Test", "Prod"] as const;
export type StageName = (typeof STAGES)[number];

export const resourceName = (base: string, stage: StageName): string => `${CONFIG.projectName}-${base}-${stage}`;
export const stackName = (kind: "Stateful" | "App", stage: StageName): string => `${CONFIG.projectName}${kind}-${stage}`;
export const isProd = (stage: StageName): boolean => stage === "Prod";

/** Site and API host names for a stage, or null without a domain (docs/standards/aws.md section 12). */
export function domainNames(stage: StageName): { site: string; api: string } | null {
  const name = CONFIG.domain.name;
  if (name === null || CONFIG.domain.hostedZoneId === null) return null;
  return isProd(stage) ? { site: name, api: `api.${name}` } : { site: `test.${name}`, api: `api.test.${name}` };
}
```

Coverage excludes `bin/app.ts`, which only instantiates the pipeline stack and is exercised by the functional synth test.
