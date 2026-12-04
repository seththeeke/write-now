# Baseline Infrastructure and Pipeline

Status: Draft, 2026-12-01.

This spec stands up the walking skeleton of `docs/playbooks/walking-skeleton.md` for WriteNow: the four packages with their build, lint and coverage gates, the local stack behind `npm run dev`, a public health route and page, and a self-mutating CodePipeline that deploys a Test and a Prod stage end to end. Every later spec lands on this delivery path. The skeleton deploys beside the legacy stacks without touching them: Test attaches `test.writenow.social` from its first deploy, and Prod serves from its default CloudFront and API Gateway URLs until the cutover in `docs/specs/02-infrastructure.md` section 7 moves `writenow.social` to it.

Related: `docs/brief.md` Clarifications "Project and Repository" 1 to 7, "Data and Infrastructure" 5; `docs/specs/02-infrastructure.md`; `docs/legacy/README.md` section 2.

## 1. Scope

1. `backend/`, `web-app/`, `cdk/` and `mobile-app/` created per their package READMEs, with every gate green.
2. The local stack: `npm run dev` starts the local server on port 4000 and the web app on port 5173.
3. The `health` bundle (`GET /v1/health`, public) and the web `/health` page and iOS health screen.
4. The `WriteNowPipeline` stack with Test and Prod stages, verification steps, a daily schedule in place of push triggers, the alert topic, failure notifications and the budget.
5. The first deploy, recorded in `docs/specs/README.md`.
6. Not in this spec: tables, buckets and the user pool (`docs/specs/02-infrastructure.md`), feature routes (`docs/specs/03-backend.md`), the marketing site and app pages (`docs/specs/04-web-app.md`).

## 2. Behavior

### 2.1 Stages and URLs

| Stage | Web | API | Domain attached |
|---|---|---|---|
| Test | `https://test.writenow.social` | `https://api.test.writenow.social` | From the first deploy |
| Prod | The distribution's default `*.cloudfront.net` URL, then `https://writenow.social` | The API's default `execute-api` URL, then `https://api.writenow.social` | At cutover (`docs/specs/02-infrastructure.md` section 7) |

1. `cdk/lib/cutover.ts` exports `PROD_CUTOVER_COMPLETE`, a boolean constant set to `false`. `domainNames("Prod")` returns `null` while it is `false`, so no Prod certificate or record competes with the legacy `WriteNowWebInfra` stack for `writenow.social`. The cutover leg sets it to `true`.
2. `domainNames("Test")` returns `test.writenow.social` and `api.test.writenow.social` from the first deploy; neither name exists in the hosted zone today.
3. The hosted zone is referenced by `fromHostedZoneAttributes` with id and name from `blueprint.config.json`; no stack creates or modifies the zone itself, and no record outside the stage's own names is touched.

### 2.2 Health

1. `GET /v1/health` returns `200` with `{ "status": "OK", "stage": "<LOCAL|TEST|PROD>" }`.
2. The web page `/health` shows the status and stage from the API. The iOS health screen shows the same.
3. The health route, page and screen stay as each stage's health check after the skeleton.

### 2.3 Pipeline

1. The pipeline `WriteNow`, in the stack `WriteNowPipeline`, is CDK Pipelines V2, self-mutating, sourcing `seththeeke/write-now` branch `master` through the CodeConnections connection whose ARN is in SSM at `/write-now/github-connection-arn`.
2. Synth runs `node scripts/run-packages.mjs ci`, `npm run lint`, `npm test`, `npm run build`, `npm run test:functional`, then `cdk synth` with cdk-nag. The iOS package is skipped in CodeBuild (no macOS); GitHub Actions runs its gates on a macOS runner.
3. Stages run in order: Deploy Test (stateful, then app), VerifyTest (`test:integration` in `backend/`, `web-app/` and `cdk/` with `INTEGRATION_SCOPE=stage`), Deploy Prod, VerifyProd (`INTEGRATION_SCOPE=readonly`).
4. A failed execution and every alarm notify the topic `WriteNow-Alerts`, which has an email subscription to `seththeeke@gmail.com`.
5. The AWS Budgets monthly budget is 25 US dollars, notifying at 80% actual, 100% actual and 100% forecast.
6. A push never starts the pipeline (`pipeline.triggerOnPush` is `false`). The EventBridge Scheduler schedule `WriteNow-DailyPipelineRun` starts it every day at 10:00 UTC, and it runs on demand from the admin console (`docs/specs/09-admin-features.md` section 2.3) or with `aws codepipeline start-pipeline-execution --name WriteNow --profile writenow`. A daily run with no new commit redeploys the same version, so its verification steps also serve as a daily check of both stages.
7. The source branch is `github.branch` from `blueprint.config.json` (`master`). The rewrite works directly on `master`, so the pipeline builds what is committed there. Before the cutover, Prod deploys only resources that touch no legacy resource (`docs/specs/02-infrastructure.md` section 7.1).
8. GitHub Actions runs the synth gates on every pull request and on pushes to `master`, with no AWS access, plus a macOS job for `mobile-app/` (`make lint`, `make test`).

### 2.4 Local Stack

1. `npm run dev` starts the backend local server with the `local` preset and Vite; `http://localhost:5173/health` shows `OK` and `LOCAL`.
2. `npm run dev -- --preset ci` starts the same stack with fakes for every capability, which the functional tests use.
3. `GET /local/status` lists the preset and each capability; `POST /local/reset` clears in-memory state.

## 3. Data Model

None in this spec. The stateful stacks exist and are empty until `docs/specs/02-infrastructure.md`.

## 4. API

| Method and path | Tier | Request | Response | Errors |
|---|---|---|---|---|
| `GET /v1/health` | Public | None | `models/api/health.ts` | None |

Bundle: `health`. Route list `healthRoutes.ts`.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| Health Lambda | `ApiBundle` with `Function` | `WriteNowApp-<Stage>` | None beyond logs |
| HTTP API | `HttpApi` | `WriteNowApp-<Stage>` | None |
| Web hosting bucket, CloudFront distribution, SPA rewrite function, response headers policy, stage `config.json` | `WebHosting` | `WriteNowApp-<Stage>` | CloudFront origin access control read on the bucket |
| Test site and API domains | `SiteDomain`, `ApiDomain` | `WriteNowApp-Test` | Certificate DNS validation records in zone `writenow.social` |
| Pipeline, CodeBuild projects | `PipelineStack` | `WriteNowPipeline` | CDK Pipelines defaults; verification steps hold only `cloudformation:DescribeStacks` on the stage stacks |
| Alert topic, budget | `PipelineStack` | `WriteNowPipeline` | Budgets and CodeStar notifications publish to the topic |
| Daily run schedule `WriteNow-DailyPipelineRun`, `cron(0 10 * * ? *)` | `PipelineStack` | `WriteNowPipeline` | `codepipeline:StartPipelineExecution` on the pipeline for the schedule's role |
| Stateful stacks | `StatefulStack` | `WriteNowStateful-<Stage>` | Empty until `docs/specs/02-infrastructure.md` |

1. `CDKToolkit` from 2022 is updated in place by `npx cdk bootstrap --profile writenow`; the qualifier stays `hnb659fds`.
2. The web hosting bucket is `write-now-web-<stage>-<account>`. It is new; the legacy `writenow.social` bucket is not used.

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| None in this spec | | | | |

Local-only routes: `GET /local/status`, `POST /local/reset`.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | `backend/`: every file, the lint-rule tests, `routeCoverage.test.ts`. `web-app/`: config loading, the health service (live and memory), `useHealth`, `HealthPage`, `liveBundleGuard`. `cdk/`: every construct and stack for Test and Prod, `domainNames` with `PROD_CUTOVER_COMPLETE` both ways, pipeline stage order and budget thresholds. `mobile-app/`: Kit models, `APIClient`, health view model at 90% or more |
| Functional | `backend/`: the health route through the local server with the `ci` preset. `web-app/`: Playwright opens `/health` on the local stack and sees `OK`, with axe. `cdk/`: `synth.test.ts` with zero cdk-nag errors. `mobile-app/`: XCUITest of the health screen against the local server |
| Integration | `backend/`: `health.integration.test.ts` against `API_URL`. `web-app/`: `/health` against `SMOKE_BASE_URL`. `cdk/`: each stage's outputs answer. Prod runs read-only |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| CodePipeline V2 and CodeBuild (ARM small, about 30 scheduled runs plus on-demand runs) | 2 US dollars |
| CloudFront, API Gateway, Lambda, S3 at skeleton traffic | Under 1 US dollar (free tier) |
| Route 53 hosted zone (existing) | 0.50 US dollars |
| CloudWatch Logs with 14 day retention | Under 1 US dollar |
| Total | Under 5 US dollars |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `BI-1` | `SK-1` of `docs/playbooks/walking-skeleton.md`: the `backend/` package, `health` bundle, shared router and responses, local server with `/local/status` and `/local/reset` | `backend` | Unit for every file and lint rules; functional: health through the local server; integration: `health.integration.test.ts` |
| `BI-2` | `SK-2`: the `web-app/` package with Tailwind, React Router, TanStack Query, `config.ts`, health service, `useHealth`, `HealthPage`, `liveBundleGuard`, `public/config.json` | `web-app` | Unit for every file; functional: Playwright `/health` with axe; integration: `/health` against `SMOKE_BASE_URL` |
| `BI-3` | `SK-3`: the `cdk/` package with `config.ts`, `cutover.ts`, `paths.ts`, `nag.ts`, the stage, empty `StatefulStack`, `AppStack` with `Function`, `HttpApi`, `ApiBundle`, `WebHosting`, `SiteDomain`, `ApiDomain`, the health routes and stage `config.json` | `cdk` | Unit for every construct and stack in Test and Prod, with and without the cutover flag; functional: `synth.test.ts` |
| `BI-4` | `SK-4`: `PipelineStack` with the source branch from the config, no push trigger, the daily schedule, synth commands, stages, verification steps, alert topic, notifications and budget; `bin/app.ts`; `.github/workflows/ci.yml` on `master` with the macOS job | `cdk` | Unit: stage order, synth commands, schedule expression and target, no push trigger, budget thresholds, verification scopes, source branch |
| `BI-5` | `SK-5`: first deploy with the owner: CDK bootstrap update, GitHub connection, push of `master`, web build, `npx cdk deploy WriteNowPipeline --profile writenow`, an on-demand start, green run recorded with both stages' URLs | `cdk` | The pipeline's verification steps |
| `BI-6` | `SK-6`: `docs/runbooks/` updated from the first deploy, `README.md` quick start rewritten for WriteNow | None | None (documentation) |
| `BI-7` | `SK-7`: the `mobile-app/` package with XcodeGen project `WriteNow`, `WriteNowKit` (models, `APIClient`, health view model), health screen, `Makefile`, `Config/` with the Test and Prod URLs from `BI-5`, deployment target iOS 26.0, bundle id `social.writenow.app` | `mobile-app` | Kit unit tests at 90% or more; functional: XCUITest health screen against the local server; integration: the same against Test |

## Appendix: Implementation Progress

### `BI-1`, 2026-12-01

1. Built `backend/`: Node.js 22, TypeScript 6.0.3 (the newest release typescript-eslint 8.74 supports), Vitest 5.1.2, ESLint 10, zod 4.6.7, all pinned. The `health` bundle (`healthRoutes.ts`, `handler.ts`, `healthController.ts`), `healthService.ts`, the shared router, route type and responses, `logger.ts` with email redaction, `models/errors.ts`, `models/api/health.ts` and `models/api/error.ts`, `allRoutes.ts`, and the local server (`settings.ts`, `eventAdapter.ts`, `providers.ts`, `server.ts`, `start.ts`) with `/local/status` and `/local/reset`.
2. The deployed handler reads `STAGE` as `TEST` or `PROD`; CDK sets it in that form (leg `BI-3`).
3. Gates: build clean; lint 0 warnings; 71 unit tests, every file at 100% lines and statements, lowest branch coverage 90% (`src/local/settings.ts`); 5 functional tests against the local server with the `ci` preset. The integration test runs in the pipeline once `BI-5` deploys Test.
4. Vitest 5 needs Node.js 22, not 23; the developer machine uses Homebrew `node@22`.

### `BI-2`, 2026-12-01

1. Built `web-app/`: React 19.3, React Router 8.5, TanStack Query 5, Vite 8 with Tailwind CSS 4, zod 4.6.7, Vitest 5 with jsdom, Playwright 1.65 with axe, ESLint 9.39 (eslint-plugin-jsx-a11y supports ESLint up to 9), all pinned. `config.ts` loads and validates `/config.json` merged with `/config.local.json`; the health service has live and memory implementations behind `services/types.ts`; `useHealth`, `HealthPage` at `/health`, a placeholder `HomePage` until `WEB-3`, `ConfigErrorPage`, the route table, `App.tsx`, `main.tsx`, `public/config.json` pointing at `http://localhost:4000`, and `liveBundleGuard`.
2. `VITE_DATA_MODE` is set by the npm scripts, and `createServices` tests `import.meta.env.VITE_DATA_MODE` directly, so the live build drops the memory branch; the guard caught the first version, which used a runtime value.
3. Gates: build clean, live bundle holds no `test-data/` module; lint 0 warnings; 38 unit tests at 100% lines, branches, functions and statements; 4 Playwright functional tests (desktop and mobile) on the local stack with the `ci` preset and zero axe violations. CI installs Chromium before the functional tier.

### `BI-3`, 2026-12-02

1. Built `cdk/`: aws-cdk-lib 2.278.0, cdk-nag 3.1.0 (a CDK validation plugin, so synth fails on any unacknowledged finding), esbuild 0.28.2 for `NodejsFunction`, all pinned. `config.ts`, `cutover.ts` (`PROD_CUTOVER_COMPLETE = false`), `paths.ts`, `nag.ts`, `stage.ts`, `StatefulStack`, `AppStack`, and the constructs `Function`, `HttpApi`, `ApiBundle`, `WebHosting`, `SiteDomain`, `ApiDomain` and `StageParameter`.
2. Decisions made while building, now part of the design: each `Function` has its own role whose only grant is writing to its log group, instead of the AWS managed execution policy; cdk-nag `L1` is acknowledged on Node.js 22 functions because the runtime follows `docs/standards/aws.md` section 8; `APIG4` is acknowledged only on routes the route list marks `PUBLIC`; route constructs are named `Route<index>`; the stateful stack holds an SSM stage marker parameter until `INF-1`, because CloudFormation rejects an empty template; the Content Security Policy names the custom API domain, or the regional `execute-api` host without one, which avoids a dependency cycle between the API's CORS rules and the distribution; without a domain (Prod before the cutover) API CORS allows any origin, which carries no risk while only `GET /v1/health` exists and changes when Prod gains its domain.
3. Gates: build clean; lint 0 warnings; 43 unit tests, every file at 100% lines and statements and at least 90% branches; the functional synth test bundles the health handler with esbuild, synthesizes Test and Prod, and reports zero cdk-nag findings. The bundled handler answers `GET /v1/health` with `200` when invoked directly under Node.js 22.

### `BI-4`, 2026-12-02

1. Built `PipelineStack` (stack `WriteNowPipeline`, pipeline `WriteNow`) from the constructs `AlertTopic`, `DeliveryPipeline` and `MonthlyBudget`, plus `lib/app.ts` and `bin/app.ts`. The pipeline is CDK Pipelines V2, self-mutating, sourcing `seththeeke/write-now` branch `master` with no push trigger, run daily at 10:00 UTC by the schedule `WriteNow-DailyPipelineRun`. Synth runs every gate, including the Playwright tier after installing Chromium's libraries with `dnf`, then synthesizes the app. Each stage is followed by a verification step running the backend, web and cdk integration suites against its outputs, with `INTEGRATION_SCOPE=stage` in Test and `readonly` in Prod; the step's role holds only `cloudformation:DescribeStacks` on its app stack.
2. The `sourceBranch` context of the original plan is not needed: work happens on `master` (`docs/brief.md` Clarifications "Project and Repository" 1).
3. CloudFront's minimum TLS version is set only with a custom certificate, where it takes effect.
4. Gates: build clean; lint 0 warnings; 59 unit tests, every file at 100% lines and statements and at least 90% branches; the functional synth of the whole app reports zero cdk-nag findings; `npm run synth` with the project profile produces the pipeline and both stage assemblies with no warnings.

### `BI-5`, 2026-12-02

1. With the owner: `CDKToolkit` updated from bootstrap version 14 to 34; connection `WriteNow-GitHub` created, its ARN stored at `/write-now/github-connection-arn`, and authorized by the owner; `master` pushed; `WriteNowPipeline` deployed.
2. Three first-deploy failures were fixed in code: the source action needed `codeconnections:UseConnection` for the connection's `codeconnections` ARN; the first CodeStar notification rule in the account raced the creation of its service-linked role; and the pipeline is named `WriteNow`, after `projectName`, as `docs/standards/aws.md` section 2 and `scripts/watch-pipeline.mjs` expect, with its failure rule named `WriteNow-PipelineFailed` so the replacement did not collide.
3. Execution `e44a05d4-c7ac-4499-ba8b-cbfc27702fc0` ran green through Build, UpdatePipeline, Assets, Test with `VerifyTest`, and Prod with `VerifyProd`, in 31 minutes. Afterwards `GET https://api.test.writenow.social/v1/health` returns `{"status":"OK","stage":"TEST"}`, the Prod API default URL returns `PROD`, both sites serve `/health` and their stage `config.json`, and the legacy `https://writenow.social` still answers `200`.

### `BI-6`, 2026-12-02

1. `README.md` is WriteNow's quick start: Node.js 22, setup, Playwright's browser, `npm run dev`, `npm run verify`, the stage URLs, and starting and following the pipeline.
2. `docs/runbooks/aws-account-setup.md` section 6 records the notification role race, the pipeline name and its rule name, and the bootstrap version move; `docs/runbooks/github-connection.md` records the `codeconnections` permission and authorizing before the first run.

### `BI-7`, 2026-12-04

1. `mobile-app/` holds the XcodeGen project `WriteNow` (targets `WriteNow`, `WriteNowTests`, `WriteNowUITests`, bundle id `social.writenow.app`, deployment target iOS 26.0) and the Swift package `WriteNowKit` with modules `WriteNowModels`, `WriteNowNetworking` and `WriteNowFeatures`.
2. `Config/Debug.xcconfig` points at `https://api.test.writenow.social`, `Config/Release.xcconfig` at the Prod API default URL from `BI-5`; `Local.xcconfig` overrides either. A missing or invalid `WriteNowAPIBaseURL` shows the configuration error screen.
3. The app icon is a 1024 pixel placeholder from the legacy brand mark, flattened without alpha; leg `IOS-10` replaces it.
4. `make test-functional` starts the backend local server with the `ci` preset through `scripts/with-local-server.sh` and runs the UI tests with `EXPECTED_STAGE=LOCAL`; `make test-integration` runs them against Test.
5. Gates: `make build` succeeds; `make lint` (SwiftLint strict) passes; `WriteNowKit` 16 tests pass with `WriteNowFeatures` and `WriteNowModels` at 100% and `WriteNowNetworking` at 98.2%; the app unit tests pass on the simulator. Partial: the UI tests (`make test-functional`, `make test-integration`) wait on this Mac's Developer Mode, which is disabled, so `xcodebuild` waits for an administrator authorization before it drives the simulator; they run once the owner enables it with `sudo DevToolsSecurity -enable`.
