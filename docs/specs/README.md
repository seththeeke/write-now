# Specs

Status: Draft, 2026-12-01. Execution starts only on the owner's go-ahead (`docs/brief.md` Clarifications "Project and Repository" 7).

The WriteNow rewrite: every spec below replaces part of the legacy system described in `docs/legacy/README.md`, on the blueprint, keeping the legacy data, users, domain and URLs.

## Specs

| Spec | Contents | Status |
|---|---|---|
| `docs/specs/01-baseline-infra.md` | Walking skeleton for WriteNow: four packages, local stack, health route, the pipeline with Test and Prod | Draft |
| `docs/specs/02-infrastructure.md` | Stateful resources per stage, import of the legacy tables and buckets, content delivery, alarms, the scripted Prod cutover | Draft |
| `docs/specs/03-backend.md` | Every backend feature: accounts, letters, content format, catalogs, sharing, notifications, receipts, safety, folders, schedules, uploads, import, statistics, migration | Draft |
| `docs/specs/04-web-app.md` | Marketing site, authentication, library, rich editor, share flow, letter views, account | Draft |
| `docs/specs/05-premium-experience-with-transaction.md` | Entitlements, gating, the Free monthly limit, admin grants, upgrade experience, App Store subscriptions | Draft |
| `docs/specs/06-ai-enabled-letter-editing.md` | Writing help on Bedrock with a personal knowledge base | Draft |
| `docs/specs/07-ios-app.md` | The native iPhone app with full parity, universal links and App Store readiness | Draft |
| `docs/specs/08-push-notifications.md` | Push notifications on iOS and in browsers: the product model for owner review, devices, delivery | Draft, product model in review |
| `docs/specs/09-admin-features.md` | The Admin role and console: pipeline runs, runtime configuration, andon cord, reports, users, Premium, statistics, audit log | Draft |
| `docs/specs/10-web-experience.md` | The warm design system, the animated marketing site, and the signed-in workspace with a sidebar, file-browser library and in-workspace editor | Approved |
| `docs/specs/11-support-mail-forwarding.md` | Readable forwarding of mail sent to `support@writenow.social` to the owner, replacing the raw SNS email subscriptions | Approved |

## Execution Order

Each leg is one commit, in this order (`docs/standards/specs-and-legs.md`). Legs marked "owner" need the owner present for AWS or App Store Connect actions.

| Phase | Legs |
|---|---|
| 1. Walking skeleton | `BI-1`, `BI-2`, `BI-3`, `BI-4`, `BI-5` (owner), `BI-6`, `BI-7` |
| 2. Stateful foundation | `INF-1`, `INF-2`, `INF-3`, `INF-4` |
| 3. Web prototype in memory mode | `WEB-1`, `WEB-2`, `WEB-3` |
| 4. Authentication, Admin role and runtime configuration | `BE-1`, `BE-2`, `WEB-4`, `ADM-1`, `ADM-2`, `ADM-3` |
| 5. Letters | `BE-3`, `BE-4`, `PRM-1`, `BE-5`, `WEB-5`, `WEB-6` |
| 6. Sharing and notifications | `BE-6`, `BE-7`, `BE-8`, `WEB-7` |
| 7. Safety, folders, schedules, statistics, account, admin console | `BE-9`, `BE-10`, `BE-11`, `BE-13`, `BE-14`, `BE-15`, `WEB-8`, `ADM-4`, `ADM-6`, `PRM-2`, `PRM-3`, `ADM-7` |
| 8. Photo import | `BE-12`, `WEB-9` |
| 8b. Web experience | `WX-1`, `WX-2`, `WX-3`, `WX-4`, `WX-5`, `WX-6` |
| 9. Writing help and the andon cord | `AI-1`, `AI-2`, `AI-3`, `AI-4`, `AI-5`, `AI-6`, `AI-7` (owner), `ADM-5` |
| 10. Push notifications, delivery after the owner approves the product model | `PUSH-1`, `PUSH-2`, `PUSH-3`, `PUSH-5` |
| 11. Prod cutover | `INF-5`, `INF-6`, `INF-7` (owner), `INF-8`, `INF-9` |
| 12. iOS app | `IOS-1`, `IOS-2`, `IOS-3`, `IOS-4`, `IOS-5`, `IOS-6`, `IOS-7`, `IOS-8`, `IOS-9`, `PUSH-4`, `PRM-4`, `IOS-10` (owner), `IOS-11` (owner) |
| 13. Transactions, after the owner approves | `PRM-5`, `PRM-6`, `PRM-7` |
| 14. Support mail | `SUP-1`, `SUP-2`, `SUP-3` (owner) |

## Recorded Runs

| Date | Pipeline execution | Test | Prod |
|---|---|---|---|
| 2026-12-02 | `e44a05d4-c7ac-4499-ba8b-cbfc27702fc0` (first run, all stages and both verification steps green) | `https://test.writenow.social`, `https://api.test.writenow.social` | CloudFront and API Gateway default URLs (stack outputs `WebUrl` and `ApiUrl` of `WriteNowApp-Prod`) |
