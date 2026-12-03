# Admin Features

Status: Draft, 2026-12-01.

This spec defines the Admin role and the admin console in the web app: an overview of each stage, the deployment pipeline with an on-demand run, runtime configuration of limits and feature switches, the andon cord that pauses costly features when spend runs over budget, moderation of reports, user lookup and suspension, Premium management, statistics, and an audit log of every admin action. The pipeline view and the andon cord follow the All Play project's admin model.

Related: `docs/brief.md` section 3.3, Clarifications "Admin" 1 to 3; `docs/specs/01-baseline-infra.md` section 2.3; `docs/specs/03-backend.md` sections 2.8 and 2.10; `docs/specs/05-premium-experience-with-transaction.md` section 2.2; `docs/specs/06-ai-enabled-letter-editing.md` section 2.4.

## 1. Scope

1. The Admin role and its enforcement.
2. The `admin` bundle and the admin console at `/admin` in the web app.
3. Runtime configuration and `ConfigService`, used by every bundle.
4. The andon cord: per-service budgets, the flag, enforcement and controls.
5. The audit log.
6. Not in this spec: admin features in the iOS app (there are none), editing letters or user content, Terms versions and site notices (set in code).

## 2. Behavior

### 2.1 Admin Role

1. The tiers are `PUBLIC`, `USER` and `ADMIN`. `ADMIN` is membership in the Cognito group `admin` of the stage's user pool, read from the `cognito:groups` claim by `resolveCaller`; `requireTier("ADMIN")` guards every admin route and returns `404 NOT_FOUND` to everyone else, so admin routes are not discoverable.
2. An admin is also a `USER` with every user feature.
3. Admins are added and removed with `npm run admin:add -- --email <email> --stage <Test|Prod>` and `npm run admin:remove` in `backend/`, which call `AdminAddUserToGroup` and `AdminRemoveUserFromGroup` with the project profile after the owner's confirmation, and write an audit entry with actor `SCRIPT`. The owner is the first admin in both stages. Group changes apply at the next token refresh, within 1 hour.
4. Locally, the `x-dev-caller: admin:<id>:<email>` header and the `demo` seed's admin user act as admins.
5. The web app shows "Admin" in the user menu only for admins; the console's routes redirect everyone else to `/library`.

### 2.2 Console Overview

`/admin` opens on the overview: the stage, the deployed commit (from the stage `config.json` field `version`, written by CDK from the pipeline's source revision), the health route's status, the andon cord's state, feature switches that are off, open report count, and the last 7 days' counters (letters created, shared, opened, accounts created).

### 2.3 Pipeline

1. `/admin/pipeline` lists the last 20 executions of the pipeline `WriteNow`, newest first: status (`IN_PROGRESS`, `SUCCEEDED`, `FAILED`, `STOPPED`, `SUPERSEDED`), trigger (`SCHEDULE` for the daily schedule's role, `ADMIN` for the admin bundle's role, `MANUAL` otherwise), start and last update times, the source commit id and message, and each stage (Source, Build, UpdatePipeline, Test, VerifyTest, Prod, VerifyProd) with its status, in order. A failed stage links to its CodeBuild log in the AWS console.
2. "Run pipeline now" starts an execution after a confirmation dialog and shows it at the top of the list. It is disabled while an execution is in progress.
3. The page refreshes every 30 seconds while an execution is in progress.
4. The pipeline is account-wide, so the Test and Prod consoles show the same executions and either can start one.

### 2.4 Runtime Configuration

1. The configuration is one document, defined by the zod schema `models/api/appConfig.ts` with a default for every field in code:

| Field | Default | Used by |
|---|---|---|
| `limits.freeMonthlyLetters` | 3 | `docs/specs/05-premium-experience-with-transaction.md` section 2.3 |
| `limits.sharesPerDay` | 50 | `docs/specs/03-backend.md` section 2.5 |
| `limits.uploadsPerDay` | 100 | `docs/specs/03-backend.md` section 2.11 |
| `limits.unlockAttemptsPerHour` | 10 | `docs/specs/03-backend.md` section 2.12 |
| `limits.aiRequestsPerMinute` | 5 | `docs/specs/06-ai-enabled-letter-editing.md` section 2.4 |
| `limits.aiRequestsPerDay` | 60 | Same |
| `limits.aiMonthlyInputTokens` | 2,000,000 | Same |
| `switches.signupsEnabled` | true | Account provisioning refuses new accounts with `503 FEATURE_DISABLED`; the sign-up pages say sign-ups are paused |
| `switches.aiEnabled` | true | Every `/v1/ai/` route |
| `switches.importEnabled` | true | Photo import routes and uploads with purpose `IMPORT` |
| `switches.scheduledSharesEnabled` | true | Creating scheduled shares; already scheduled shares still run |
| `switches.pushEnabled` | true | Push delivery (`docs/specs/08-push-notifications.md`) |

2. Each limit has bounds in the schema (for example `freeMonthlyLetters` 0 to 100), and the console rejects values outside them.
3. The current document is stored per stage with a `version`. `PUT /v1/admin/config` takes the whole document and `expectedVersion`, validates it, writes the new version and a history item in one transaction, and returns `409 REVISION_CONFLICT` when another admin saved first.
4. `ConfigService.get()` reads the document with `GetItem`, merges it over the defaults, and caches it for 60 seconds per Lambda container (0 seconds locally). A failed read or an invalid stored document uses the defaults and logs an error, which alarms, so a configuration problem never stops the app.
5. A switched-off feature returns `503 FEATURE_DISABLED` with a message naming the feature. `GET /v1/app-config` (public) returns the switches and the limits clients display, and the web and iOS apps hide switched-off features.
6. `/admin/config` shows the current values beside their defaults, edits them with validation, shows a diff before saving, and lists the history with who changed what and when, with "Restore this version".

### 2.5 Andon Cord

1. The stack `WriteNowPipeline` holds two monthly cost budgets filtered by service: `WriteNow-Bedrock` (`Amazon Bedrock`, 20 US dollars) and `WriteNow-Textract` (`Amazon Textract`, 5 US dollars). Each notifies on actual spend at 100%, 150% and 200% to the SNS topic `WriteNow-Andon` and the alert email, so a cord released mid-month is pulled again if spend keeps growing.
2. The `andonCord` function in `WriteNowPipeline`, subscribed to `WriteNow-Andon`, writes the andon flag in both stages' Library tables with `pulled` true, the budget name as `reason`, `pulledBy` `BUDGET` and the time.
3. While the flag is pulled in a stage, every AI route and photo import route returns `503 PAUSED` with "Writing help and photo import are paused right now. Please try again later." Every other feature keeps working. The flag is read through `ConfigService` with the same 60 second cache; a failed read does not pause anything.
4. `/admin/andon` (also on the overview) shows the flag, its reason and who pulled it, and "Pull" and "Release" with a confirmation; `PUT /v1/admin/andon` writes it with `pulledBy` `ADMIN`. Each stage is released on its own.
5. The web and iOS apps show a banner in the editor and import screens while paused.

### 2.6 Reports and Users

1. `/admin/reports` lists reports by status (`OPEN` first, oldest first), each with the reported letter rendered read-only, the reporter's and author's account ids and emails, the reason and details, and the actions of `docs/specs/03-backend.md` section 2.8 rule 4. Resolving writes `resolvedBy` and `resolvedAt`.
2. `/admin/users` finds an account by email or account id and shows its creation date, tier and entitlement sources, letters created and shared, reports filed and received, suspension state, and whether it is an admin. Actions: Suspend (disables the Cognito user and sets `suspendedAt`; the account's letters stay visible to their recipients unless removed by a report decision) and Unsuspend.
3. The console never shows letter content except a reported letter on its report.

### 2.7 Premium and Statistics

1. `/admin/premium` lists Premium accounts and grants and revokes Premium through the routes of `docs/specs/05-premium-experience-with-transaction.md` section 2.2.
2. `/admin/stats` charts the daily counters of `docs/specs/03-backend.md` section 2.10 for 7, 30 and 90 days, with totals, the Premium account count, and AI usage totals (requests and tokens, from the usage records of `docs/specs/06-ai-enabled-letter-editing.md` section 3).

### 2.8 Audit Log

1. Every admin write (configuration, andon, report resolution, suspension, Premium grant and revoke, pipeline start, admin group changes by script) writes an audit entry: actor account id and email, action, target, before and after values, time.
2. `/admin/audit` lists entries newest first, filtered by action and actor.
3. Audit entries are kept for 2 years.

## 3. Data Model

| Entity | Table | Key | Attributes | Indexes | Retention |
|---|---|---|---|---|---|
| Configuration | `WriteNow-Library-<Stage>` | `CONFIG#APP` / `CURRENT` | `version`, `document` (map), `updatedBy`, `updatedAt` | None | Kept |
| Configuration history | `WriteNow-Library-<Stage>` | `CONFIG#APP` / `V#<version padded to 6 digits>` | `document`, `updatedBy`, `updatedAt` | None | Kept |
| Andon flag | `WriteNow-Library-<Stage>` | `SYSTEM#ANDON` / `FLAG` | `pulled`, `reason`, `pulledBy`, `updatedAt` | None | Kept |
| Audit entry | `WriteNow-Library-<Stage>` | `AUDIT#<yyyy-mm>` / `<timestamp>#<entryId>` | `actorAccountId`, `actorEmail`, `action`, `target`, `before`, `after` | `GSI1`: `AUDIT_ACTOR#<accountId>` / `<timestamp>` | `ttl` 2 years |
| Suspension | `AccountTable` / `WriteNow-Account-Test` | `id` | `suspendedAt`, `suspendedBy` | None | Until unsuspended |

## 4. API

| Method and path | Tier | Request | Response | Errors |
|---|---|---|---|---|
| `GET /v1/app-config` | `PUBLIC` | None | `publicAppConfig.ts` | None |
| `GET /v1/admin/overview` | `ADMIN` | None | `adminOverview.ts` | None |
| `GET /v1/admin/deployments` | `ADMIN` | None | `deployments.ts` | None |
| `POST /v1/admin/deployments` | `ADMIN` | None | `deploymentStarted.ts` | `CONFLICT` when one is running |
| `GET /v1/admin/config` | `ADMIN` | None | `adminConfig.ts` (current, defaults, version) | None |
| `PUT /v1/admin/config` | `ADMIN` | `updateConfigRequest.ts` | `adminConfig.ts` | `VALIDATION_ERROR`, `REVISION_CONFLICT` |
| `GET /v1/admin/config/history` | `ADMIN` | Query `cursor` | `configHistory.ts` | None |
| `GET /v1/admin/andon` | `ADMIN` | None | `andon.ts` | None |
| `PUT /v1/admin/andon` | `ADMIN` | `andonRequest.ts` | `andon.ts` | `VALIDATION_ERROR` |
| `GET /v1/admin/reports` | `ADMIN` | Query `status`, `cursor` | `reportList.ts` | None |
| `PATCH /v1/admin/reports/{id}` | `ADMIN` | `resolveReportRequest.ts` | `report.ts` | `VALIDATION_ERROR`, `NOT_FOUND` |
| `GET /v1/admin/users` | `ADMIN` | Query `email` or `accountId` | `adminUser.ts` | `NOT_FOUND` |
| `PUT /v1/admin/users/{accountId}/suspension` | `ADMIN` | `suspensionRequest.ts` | `adminUser.ts` | `NOT_FOUND` |
| `GET /v1/admin/stats` | `ADMIN` | Query `days` (7, 30, 90) | `adminStats.ts` | `VALIDATION_ERROR` |
| `GET /v1/admin/audit` | `ADMIN` | Query `action`, `actor`, `cursor` | `auditList.ts` | None |
| Premium routes | `ADMIN` | `docs/specs/05-premium-experience-with-transaction.md` section 4 | | |

Bundle: `admin`, route list `adminRoutes.ts`. `GET /v1/app-config` appends to `publicRoutes.ts`.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| `admin` bundle and its role `WriteNow-AdminApiRole-<Stage>` | `ApiBundle` | App | Library read and write; accounts read and update; letters read and update `moderationStatus`; `cognito-idp:AdminDisableUser`, `AdminEnableUser`, `AdminListGroupsForUser` on the stage pool; `codepipeline:ListPipelineExecutions`, `GetPipelineExecution`, `ListActionExecutions`, `StartPipelineExecution` on the pipeline `WriteNow` |
| Config reads | Every bundle | App | `dynamodb:GetItem` on the Library table (already granted) |
| Budgets `WriteNow-Bedrock`, `WriteNow-Textract` and topic `WriteNow-Andon` | `PipelineStack` | `WriteNowPipeline` | Budgets publish to the topic |
| `andonCord` function | `Function` subscribed to `WriteNow-Andon` | `WriteNowPipeline` | `dynamodb:PutItem` on the two stages' Library tables, item `SYSTEM#ANDON` only (leading keys condition) |
| Stage `config.json` field `version` | `WebHosting` | App | None |
| Config read failure log metric filter and alarm | `Alarm` | App | Publish to `WriteNow-Alerts` |

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| Deployment pipeline | CodePipeline | Fixture executions in memory; "Run pipeline now" adds an `IN_PROGRESS` execution that succeeds after 10 seconds | Same fixtures | `APP_PIPELINE` (`fixture`, `codepipeline`) |
| Configuration and andon | Library table | In-memory Library DAO | Same | `APP_STORAGE` |

1. `POST /local/run/andon` simulates a budget notification and pulls the cord locally.
2. `APP_PIPELINE=codepipeline` with `npm run dev:aws` shows the real pipeline locally, read through the project profile.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | Tier resolution and `404` for non-admins on every admin route; `ConfigService` defaults, merging, bounds, cache expiry with an injected clock, fallback on read failure; every switch and limit enforced at its route; andon enforcement on AI and import routes only; status and trigger mapping of pipeline executions; audit entries for every write; the `andonCord` function for each budget notification |
| Functional | On the local stack with an admin seed: overview, run the fixture pipeline, change a limit and see it enforced, switch AI off and see `503`, pull and release the andon cord, resolve a report, suspend and unsuspend a user, grant Premium, audit entries for each; Playwright with axe on every console page |
| Integration | Test: an `itest-` non-admin gets `404` on admin routes; an `itest-` admin reads overview, deployments, config and audit; a config change round trip restored to the previous version. Prod runs none, because the pipeline holds no admin token |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Two added AWS Budgets (two of the account's budgets are free; the third onward costs 0.62 US dollars each) | 0.62 to 1.24 US dollars |
| `andonCord` function, topic | 0 US dollars |
| Alarm | 0.10 US dollars |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `ADM-1` | `ADMIN` tier with `404` for others, `admin:add` and `admin:remove` scripts, audit log, `admin` bundle with the overview, web console shell with navigation and overview | `backend`, `cdk`, `web-app` | Unit; functional: admin and non-admin access; integration: `404` for an `itest-` user in Test |
| `ADM-2` | `appConfig.ts`, `ConfigService`, config routes and history, `GET /v1/app-config`, every limit and switch read through it, client handling of `FEATURE_DISABLED` | `backend`, `cdk` | Unit; functional: limit change enforced, switch off returns `503`; integration: config round trip in Test |
| `ADM-3` | Web configuration page with diff and history | `web-app` | Unit; functional: edit, conflict, restore with axe |
| `ADM-4` | Pipeline page and routes, pipeline capability with CodePipeline and fixtures, `version` in `config.json` | `backend`, `cdk`, `web-app` | Unit; functional: run the fixture pipeline; integration: deployments listed in Test |
| `ADM-5` | Andon cord: budgets, topic, `andonCord` function, flag, enforcement, admin panel, client banners | `backend`, `cdk`, `web-app` | Unit; functional: pull and release through `/local/run/andon`; integration: flag read and released in Test |
| `ADM-6` | Reports and users pages and routes, suspension | `backend`, `web-app` | Unit; functional: resolve and suspend flows; integration: report resolution in Test |
| `ADM-7` | Premium and statistics pages | `web-app`, `backend` | Unit; functional: grant flow and charts with axe; integration: stats in Test |

## Appendix: Implementation Progress

No legs built yet.
