# Playbook: Walking Skeleton

Status: Playbook. Phase 1 of `docs/standards/specs-and-legs.md` section 3.

Builds the leanest slice of every package, a public health route and a page that calls it, and deploys it through the pipeline to Test and Prod. After this, every feature leg lands on a working delivery path. Each leg below is one commit, executed with `docs/playbooks/execute-a-leg.md`. Install the current release of every dependency, pinned exactly.

## Legs

| Leg | Scope | Tests |
|---|---|---|
| `SK-1` | `backend/` package per `backend/README.md` section 4: configs, `logger.ts`, `models/errors.ts`, `models/api/health.ts`, the `health` bundle (`healthRoutes.ts` with `GET /v1/health` public, `handler.ts`, `healthController.ts`), `service/healthService.ts`, the shared router and response helpers, and the local server (`src/local/`: `settings.ts` with the presets of `docs/standards/local-development.md` section 2, `eventAdapter.ts`, `server.ts`, `providers.ts`, `start.ts`) with `GET /local/status` and `POST /local/reset` | Unit for every file, lint-rule tests, `routeCoverage.test.ts`; functional: the health route through the local server with the `ci` preset; integration: `health.integration.test.ts` against `API_URL` |
| `SK-2` | `web-app/` package per `web-app/README.md` section 4: `config.ts`, the health service (live and memory), `useHealth` hook, `HealthPage` at `/health` showing status and stage, `App.tsx` with routes, `public/config.json` pointing at the local server, `liveBundleGuard` | Unit for every file and lint-rule tests; functional: Playwright opens `/health` on the local stack and sees `OK`, with axe; integration: the same against `SMOKE_BASE_URL` |
| `SK-3` | `cdk/` package per `cdk/README.md` section 4: `config.ts`, `paths.ts`, `nag.ts`, the stage, `StatefulStack` (empty until data exists), `AppStack` with the `Function`, `HttpApi`, `ApiBundle` and `WebHosting` constructs, the health bundle's routes from its route list, and the stage `config.json` | Unit for every construct and stack, including Test and Prod branches; functional: `synth.test.ts` with zero cdk-nag errors |
| `SK-4` | `PipelineStack` (`docs/standards/aws.md` section 10): source from the config, synth commands, Test and Prod stages with verification steps running `test:integration` in `backend/`, `web-app/` and `cdk/`, the alert topic, failure notifications and the budget; `bin/app.ts` | Unit for the pipeline stack: stages in order, synth commands, budget thresholds, verification scopes |
| `SK-5` | First deploy, with the owner: the manual steps in section 2 below, then a recorded green run in `docs/specs/README.md` (execution id and both stages' URLs) | The pipeline's own verification steps |
| `SK-6` | `docs/runbooks/` updated with anything the first deploy taught, and the `README.md` quick start checked against what happened | None (documentation) |
| `SK-7` | `mobile-app/`, when in scope, per `mobile-app/README.md`: XcodeGen project, Kit package with models, `APIClient` and a health view model, a health screen, `Makefile`, `Config/` with the Test and Prod URLs from `SK-5` | Kit unit tests at 90% or more; functional: XCUITest of the health screen against the local server; integration: the same against Test |

`npm run dev` at the root starts the local stack from `SK-2` onward: `http://localhost:5173/health` shows `OK` from the local server.

## 1. Before SK-1

1. `npm run check` passes and `aws sts get-caller-identity --profile <profile>` succeeds (`docs/playbooks/start-a-project.md` section 1).
2. Node.js 22 is active (`.nvmrc`).

## 2. First Deploy (SK-5)

These steps run once per account. Each mutating step needs the owner's confirmation immediately before it runs.

1. Account limits: check the new-account items in `docs/runbooks/aws-account-setup.md` section 5. CloudFront verification and the CodeBuild quota can take a day, so request them first.
2. CDK bootstrap: `cd cdk && npx cdk bootstrap --profile <profile>`.
3. GitHub connection: `docs/runbooks/github-connection.md`. The owner authorizes it in the console.
4. Push `main` to the GitHub repository in the config.
5. Build the web app, which the app stack publishes: `npm run build --prefix web-app`.
6. Deploy the pipeline: `cd cdk && npx cdk deploy <ProjectName>Pipeline --profile <profile>`. From here the pipeline deploys itself and both stages.
7. Watch it: `node scripts/watch-pipeline.mjs` until the execution succeeds. On a failure, read the failed action's CodeBuild log, fix, commit and push.
8. When `alertEmail` is set, the owner confirms the SNS subscription email.
9. Open each stage's `WebUrl` output at `/health`. Both show `OK` and their stage.

## 3. After the Skeleton

The skeleton's health route, page and screen stay as each stage's health check. Phase 2 starts: the web prototype in memory mode, from the first feature spec.
