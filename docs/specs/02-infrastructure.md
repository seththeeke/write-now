# Stateful Infrastructure and Stack Transition

Status: Draft, 2026-12-01.

This spec defines every stateful resource of WriteNow per stage and moves ownership of the legacy production data from the hand-deployed CDK v1 and SAM stacks into the blueprint's `WriteNowStateful-Prod` stack without deleting, replacing or rewriting any table, bucket or item. It also keeps `writenow.social`, its email records and every URL already sent to users working, and ends with a scripted, reversible cutover that retires `WriteNowInfraStack` and `WriteNowWebInfra`.

Related: `docs/brief.md` Clarifications "Data and Infrastructure" 1 to 5, "Identity" 1 and 2, Constraints 2, 3 and 5; `docs/legacy/README.md` section 2; `docs/specs/01-baseline-infra.md`; `docs/specs/03-backend.md` section 3.

## 1. Scope

1. The stateful stack per stage: DynamoDB tables, S3 buckets, the Cognito User Pool and its clients and groups. Push secrets are added to it by `docs/specs/08-push-notifications.md`, and the App Store API secret by `docs/specs/05-premium-experience-with-transaction.md`.
2. CloudFormation resource import of the four legacy tables and three legacy buckets into `WriteNowStateful-Prod`.
3. Additive changes to the legacy tables: new global secondary indexes and deletion protection, applied before the import.
4. Delivery of stationery, legacy imported photos and new attachments through each stage's CloudFront distribution.
5. Operational alarms (issue #76).
6. The scripted Prod cutover, its verification and its rollback.
7. Not in this spec: the code that reads and writes these resources (`docs/specs/03-backend.md`), the web hosting and API constructs (`docs/specs/01-baseline-infra.md`).

## 2. Behavior

### 2.1 Ownership Rules

1. No leg deletes a DynamoDB table, an S3 bucket or an object or item in them, and no leg changes a property that makes CloudFormation replace a stateful resource. `cdk/tests/unit/stacks/statefulGuard.test.ts` asserts, for Prod, that every table and bucket keeps its physical name, logical id, key schema and `DeletionPolicy: Retain`, and fails on any change to them.
2. Every stateful resource in both stages has `RemovalPolicy.RETAIN`. `WriteNowStateful-Prod` has termination protection. Prod tables have deletion protection and point-in-time recovery.
3. Prod keeps the legacy physical names of imported resources (section 3). Every resource created new follows `docs/standards/aws.md` section 7.
4. Resources created by hand before the rewrite and not listed for import stay outside every stack and untouched: buckets `writenow.social`, `write-now-email-images-bucket`, `write-now-support-email-bucket`; the legacy user pool `WriteNowPrototypeUserPool`; the SES identities, templates and receipt rule set `ForwardEmailWriteNowDomain`; the SNS topic `SupportEmailForwardingTopic`; the hosted zone and its `MX`, `TXT`, DKIM and validation records. The one addition is the Prod Lambda subscription on `SupportEmailForwardingTopic` (`docs/specs/11-support-mail-forwarding.md`).
5. The stateful stack never references the app stack. The app stack receives tables, buckets, the user pool and the secret as constructor props.

### 2.2 Tables

1. Each stage has five tables. The four legacy-shaped tables keep the legacy key schema `id` (string) so legacy items need no rewrite; the fifth, Library, is a single-table design for every new entity (`docs/specs/03-backend.md` section 3).
2. The four new indexes on legacy tables are created on the live Prod tables by the cutover script before the import (section 7.1 step 3), one at a time, because DynamoDB creates one global secondary index per table update and the backend needs them from its first Prod request. The import template already contains them, so the imported stack matches the live tables.
3. Streams stay enabled on the imported tables with their current view type, so no stream ARN changes; no new code consumes them.

### 2.3 Buckets and Content Delivery

1. Each stage's CloudFront distribution serves, besides the web app:

| Path pattern | Origin | Origin path | Access |
|---|---|---|---|
| `/stationery/*` | Stationery bucket | `/stationary` | Origin access control |
| `/legacy-imports/*` | `write-now-import-letter-bucket` (Prod only) | None | Origin access control |
| `/media/qr/*` | Attachments bucket | `/public` | Origin access control; QR images only, public by design |

2. Stationery keys keep the legacy layout `stationary/<key>` in both stages, so the legacy `stationaryKey` values resolve unchanged.
3. The stationery source images move from `docs/legacy/stationery/` into `cdk/assets/stationery/`, arranged by the catalog keys, and a `BucketDeployment` with `prune: false` uploads them to the stage's stationery bucket. It never deletes an object.
4. `write-now-qr-code-bucket` keeps public read on `s3:GetObject`, because QR images in emails already sent link to it directly. New QR images are stored in the attachments bucket under `public/qr/` and linked through `/media/qr/`, which needs no signature.
5. `stationary-bucket` and `write-now-import-letter-bucket` keep public read until leg `INF-8`, which replaces their bucket policies with origin access control only, after every client reads them through CloudFront. Object ACLs are left as they are; the bucket policy and a bucket-level public access block decide access.
6. Private uploads are never served through CloudFront; the API returns presigned S3 `GET` URLs valid for 15 minutes (`docs/specs/03-backend.md` section 2.11).
7. The attachments bucket is new, private, encrypted with S3 managed keys, enforces SSL, has a lifecycle rule aborting incomplete multipart uploads after 1 day, and holds uploads under `uploads/<accountId>/` (letter images, imports, knowledge base files) and `public/qr/`.

### 2.4 User Pool

1. Each stage has the pool `WriteNow-Users-<Stage>`: email as the sign-in name, self sign-up, email verification by code, account recovery by email, password minimum 8 characters with lowercase, uppercase and digits, Essentials feature plan, deletion protection in Prod.
2. Email is sent through SES from `noreply@writenow.social` with reply-to `support@writenow.social`, using the existing verified domain identity.
3. Group: `admin`. Premium is an entitlement record, not a group (`docs/specs/05-premium-experience-with-transaction.md` section 2.1).
4. App clients: `web` and `ios`, both public (no secret), SRP and refresh token auth, access token validity 1 hour, refresh token validity 30 days, token revocation on.
5. The pool has no Lambda triggers. Accounts are provisioned on the first authenticated API call (`docs/specs/03-backend.md` section 2.1), so the stateful stack never depends on code in the app stack.

### 2.5 Secrets

1. Secrets live in the stateful stack through the `Secret` construct. Their values are written once by the owner from the runbook named in the spec that adds them, and never appear in the repository.

## 3. Data Model

### 3.1 Tables Per Stage

| Entity | Test table | Prod table | Key | Indexes after this spec | Retention |
|---|---|---|---|---|---|
| Account | `WriteNow-Account-Test` | `AccountTable` (imported) | `id` | `UsernameIndex` (`username`, legacy, kept), `EmailIndex` (`email`), `AuthReferenceIndex` (`authenticationReferenceId`) | Kept until account deletion |
| Letter | `WriteNow-Document-Test` | `DocumentTable` (imported) | `id` | `AccountIdIndex` (`accountId`, legacy, removed by `INF-9`), `AccountLettersIndex` (`accountId`, sort `lastModifiedTimestamp` number, projection `INCLUDE` of the list fields), `ReceiverEmailIndex` (`receiverEmail`, sort `sentTimestamp` number, projection `INCLUDE` of the inbox fields) | Kept until deleted by its author |
| Stationery | `WriteNow-Stationery-Test` | `StationaryTable` (imported) | `id` | None | Kept |
| Scheduled share | `WriteNow-ScheduledShare-Test` | `ScheduledUpdateTableV2` (imported) | `id` | `ScheduledDateIndex` (`dateField`, legacy, kept), `AccountIdIndex` (`accountId`, legacy) | Deleted when the share runs or is cancelled |
| Library | `WriteNow-Library-Test` | `WriteNow-Library-Prod` (new) | `PK`, `SK` | `GSI1` (`GSI1PK`, `GSI1SK`) | Per entity, `ttl` attribute (`docs/specs/03-backend.md` section 3) |

Test tables are created with the same key schemas, stream settings and indexes as their Prod counterparts after this spec, so code is identical across stages. Item attributes are defined in `docs/specs/03-backend.md` section 3.

### 3.2 Buckets Per Stage

| Bucket | Test | Prod |
|---|---|---|
| Stationery | `write-now-stationery-test-<account>` (new) | `stationary-bucket` (imported) |
| Attachments | `write-now-attachments-test-<account>` (new) | `write-now-attachments-prod-<account>` (new) |
| Legacy QR codes | None | `write-now-qr-code-bucket` (imported, public read kept) |
| Legacy imports | None | `write-now-import-letter-bucket` (imported) |
| Web hosting | `write-now-web-test-<account>` (`docs/specs/01-baseline-infra.md`) | `write-now-web-prod-<account>` |

## 4. API

None in this spec.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| Five tables per stage | `Table`, with an `importedName` prop for Prod legacy tables | `WriteNowStateful-<Stage>` | Granted per bundle in `docs/specs/03-backend.md` section 5 |
| Stationery, attachments buckets | `Bucket` (new project construct: private, SSL enforced, S3 managed encryption, `RETAIN`) | `WriteNowStateful-<Stage>` | CloudFront origin access control read; per bundle writes |
| Legacy QR and import buckets | `Bucket` with `importedName` and `legacyPublicRead` props | `WriteNowStateful-Prod` | Public `s3:GetObject` on the QR bucket; CloudFront read on the import bucket |
| Stationery upload | `BucketDeployment` from `cdk/assets/stationery/`, `prune: false` | `WriteNowApp-<Stage>` | Write to the stationery bucket prefix `stationary/` |
| User pool, clients, groups | `UserPool` | `WriteNowStateful-<Stage>` | `ses:SendEmail` for Cognito on the domain identity |
| Secrets added by later specs | `Secret` (new project construct) | `WriteNowStateful-<Stage>` | Read only by the functions their spec names |
| CloudFront behaviors | `WebHosting` gains `extraOrigins` | `WriteNowApp-<Stage>` | Origin access control per origin |
| Alarms | `Alarm` | `WriteNowApp-<Stage>` | Publish to `WriteNow-Alerts` |

## 6. Operations

Each alarm notifies `WriteNow-Alerts` (issue #76).

| Alarm | Condition |
|---|---|
| API 5xx | HTTP API 5xx count over 5 in 5 minutes |
| Lambda errors | Any bundle's error count over 3 in 5 minutes |
| Lambda duration | Any bundle's p95 duration over 80% of its timeout for 15 minutes |
| Dead-letter queue | Any dead-letter queue depth above 0 |
| DynamoDB throttles | Any table's throttled requests above 0 in 5 minutes |
| SES bounce rate | Bounce rate above 4% |
| Bedrock throttles | The throttling log metric filter above 0 in 5 minutes (`docs/standards/ai-features.md` section 7) |

## 7. Prod Cutover

### 7.1 Sequence

The cutover runs after the Test stage passes every spec's integration tests and the owner gives the go-ahead. `cdk/cutover/cutover.ts` runs each step by name (`npm run cutover -- <step>` in `cdk/`), prints what it will change, and waits for the owner's typed confirmation before each mutating call. Every step is idempotent and records its result in `cdk/cutover/state.json` (git-ignored). Users see a maintenance page for at most 30 minutes.

| Step | Name | Action |
|---|---|---|
| 1 | `preflight` | Read-only: confirms the four tables and three buckets exist, their deletion policies are `Retain` in `WriteNowInfraStack`, item counts, that `WriteNowStateful-Prod` and `WriteNowApp-Prod` are deployed and healthy, and that the import template matches each table's live key schema, billing mode, stream and PITR settings |
| 2 | `backup` | On-demand DynamoDB backups of the four tables named `cutover-<table>-<date>`, and an object listing of the three buckets written to the attachments bucket under `cutover/` |
| 3 | `indexes` | Additive `UpdateTable` calls on the live tables: `EmailIndex`, then `AuthReferenceIndex` on `AccountTable`, then `AccountLettersIndex`, then `ReceiverEmailIndex` on `DocumentTable`, each waiting for `ACTIVE`; then deletion protection on all four. The legacy application keeps working throughout, because it never reads these indexes |
| 4 | `maintenance` | Replaces `index.html` in bucket `writenow.social` with the maintenance page and invalidates the distribution of `WriteNowWebInfra`, after copying the current object to `index.legacy.html` |
| 5 | `export-catalog` | Writes the 105 `StationaryTable` items as `backend/data/stationery/<id>.json` files and diffs them against the repository catalog; the step stops when they differ, and the catalog commit lands before step 9 |
| 6 | `retain-policies` | Updates `WriteNowInfraStack` with its deployed template plus `DeletionPolicy: Retain` on the three bucket policies; the script refuses the change set unless it modifies exactly those three resources without replacement |
| 7 | `delete-legacy-api` | Deletes `WriteNowInfraStack`. Tables, buckets and bucket policies are retained; Lambdas, APIs, queues, the topic, the schedule rule and event source mappings are deleted |
| 8 | `import` | Runs the CDK import of `WriteNowStateful-Prod` with context `importLegacy=true` and a resource mapping file for the four tables and three buckets; with `importLegacy=true` the stateful stack synthesizes only its existing resources plus the seven to import, each matching its live configuration including the step 3 indexes |
| 9 | `cutover-flag` | Commits `PROD_CUTOVER_COMPLETE = true` and pushes; the pipeline deploys the bucket policies, the Prod data bundles and the domain resources; the script follows the pipeline with `scripts/watch-pipeline.mjs` |
| 10 | `delete-legacy-web` | Deletes `WriteNowWebInfra` with `--retain-resources S3Bucket` after a first attempt fails on the non-empty bucket, which frees the `writenow.social` alias and record; bucket `writenow.social` is retained untouched |
| 11 | `domain` | Re-runs the Prod deploy that attaches `writenow.social` and `api.writenow.social`, waits for the certificate and distribution, and checks both names answer |
| 12 | `migrate-users` | Invokes the user migration job (`docs/specs/03-backend.md` section 2.1 rule 4) without `notify`, which creates and links every verified legacy user and writes the email claim item of every existing account, sends no email, and prints each account it linked, by account id only |
| 13 | `verify` | Runs `test:integration` with `INTEGRATION_SCOPE=readonly` against Prod, opens five legacy `/view/<id>` and `/letters/<id>` URLs, and loads two legacy QR images |
| 14 | `notify-users` | When the owner chooses, after launch: invokes the migration job with `notify`, which emails "WriteNow has a new home" to every migrated user not yet told, once each, and prints their account ids |

Steps 9 and 11 combine when the certificate validates within the pipeline run. Before step 9, `WriteNowApp-Prod` deploys only the health bundle, the web hosting with the marketing site, and the bundles that use no legacy table.

### 7.2 Rollback

1. Through step 6, rollback restores `index.html` from `index.legacy.html`; nothing else changed.
2. After step 7, the legacy API cannot be restored from `master`, because its Node.js 12 functions cannot be created. Rollback instead finishes the cutover forward; the backups from step 2 restore data if an item was damaged, by point-in-time recovery or by restoring a backup to a new table and copying items back.
3. After step 10, rollback of the domain re-creates the `A` record to the Prod distribution only; the legacy distribution is gone.

## 8. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| Storage | The stage's DynamoDB tables | In-memory DAOs | In-memory DAOs | `APP_STORAGE` (`memory`, `dynamodb-test`) |
| Blob storage | S3 attachments and stationery buckets | `backend/.local/blobs/` served by the local server at `/media/*` and `/stationery/*` | In-memory map | `APP_BLOBS` (`local-dir`, `s3-test`, `memory`) |

1. Locally, `/stationery/*` serves `cdk/assets/stationery/` directly, so the web app and iOS simulator show real stationery with no AWS access.
2. `dynamodb-test` points the local server at the Test tables with the project profile, for checking data shapes against real DynamoDB.

## 9. Testing

| Tier | Tests |
|---|---|
| Unit | `cdk/`: `statefulGuard.test.ts`; every table, bucket, pool and secret for Test and Prod; Prod legacy names and Test new names; the `importLegacy` synthesis containing only importable resources; the CloudFront behaviors; every alarm; `cutover.ts` steps with the AWS SDK mocked |
| Functional | `cdk/`: `synth.test.ts` with zero cdk-nag errors, with `PROD_CUTOVER_COMPLETE` both ways and with `importLegacy=true` |
| Integration | `cdk/`: each stage's tables, buckets and pool exist with the expected names, indexes are `ACTIVE`, `/stationery/alphabet/A.png` returns an image through CloudFront, the QR bucket answers anonymously; Prod runs read-only |

## 10. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| DynamoDB on demand, five tables per stage at current volume | Under 1 US dollar |
| PITR on Prod tables (under 1 MB of data) | Under 0.10 US dollars |
| S3 storage for stationery, attachments, legacy buckets (under 1 GB) | Under 0.10 US dollars |
| Cognito Essentials under 10,000 monthly active users | 0 US dollars |
| CloudWatch alarms, about 20 | 2 US dollars |
| On-demand backups at cutover | Under 0.10 US dollars |
| Total | Under 5 US dollars |

## 11. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `INF-1` | `Table` construct `importedName` support, `Bucket` and `Secret` constructs, `statefulGuard.test.ts`; Test and Prod stateful stacks with the Library table, attachments bucket, Test stationery bucket, user pool, clients and groups; Prod legacy tables and buckets not yet present | `cdk` | Unit for constructs and both stacks; functional synth; integration: Test pool and tables exist |
| `INF-2` | Test-only legacy-shaped tables (`WriteNow-Account-Test`, `WriteNow-Document-Test`, `WriteNow-Stationery-Test`, `WriteNow-ScheduledShare-Test`) with the full index set of section 3.1 | `cdk` | Unit: names, keys, indexes; integration: tables `ACTIVE` in Test |
| `INF-3` | Stationery assets moved to `cdk/assets/stationery/`, `BucketDeployment` with `prune: false`, CloudFront `/stationery/*` and `/media/qr/*` behaviors, local server `/stationery/*` | `cdk`, `backend` | Unit: behaviors and deployment props; functional: local `/stationery/alphabet/A.png`; integration: Test stationery image through CloudFront |
| `INF-4` | Alarms of section 6 | `cdk` | Unit: each alarm's metric and threshold; integration: alarms exist in Test |
| `INF-5` | `importLegacy` synthesis of `WriteNowStateful-Prod` with the four legacy tables (including the four new indexes and deletion protection) and three legacy buckets matching their live configuration, and the import resource mapping file | `cdk` | Unit: imported resources' properties equal the recorded live configuration; functional: synth with `importLegacy=true` |
| `INF-6` | `cdk/cutover/` script with steps 1 to 14, `npm run cutover`, the maintenance page | `cdk` | Unit: every step with mocked SDK clients, idempotency from `state.json`, confirmation prompts, refusal of a change set that touches other resources; integration: `preflight` read-only against Prod |
| `INF-7` | The cutover run with the owner, steps 1 to 13, including `PROD_CUTOVER_COMPLETE = true`, and step 14 when the owner chooses to announce the move | `cdk` | The pipeline's VerifyProd and step 13 |
| `INF-8` | Origin access control only on `stationary-bucket` and `write-now-import-letter-bucket`: bucket policies without public read and a bucket-level public access block (issue #102) | `cdk` | Unit: policies; integration: direct S3 URL returns 403, CloudFront URL returns 200 |
| `INF-9` | Removes the legacy `AccountIdIndex` from `DocumentTable` after `AccountLettersIndex` serves every owner query, which ends the full-item copy every letter write made into it; removing an index deletes no item | `cdk`, `backend` | Unit: no code path names `AccountIdIndex`; integration: owner queries in Prod read-only |

## Appendix: Implementation Progress

### `INF-1`, 2026-12-04

1. Constructs `Table` (with `importedName`), `Bucket` (with `importedName`, `legacyPublicRead` and the 1 day multipart abort), `Secret` and `UserPool` in `cdk/lib/constructs/`. `Table` is the `AWS::DynamoDB::Table` resource type, which a legacy table can be imported into.
2. `WriteNowStateful-<Stage>` holds the Library table, the attachments bucket, the user pool with its `web` and `ios` clients and `admin` group, and in Test the stationery bucket. Prod's stationery bucket is the legacy `stationary-bucket`, added at the import.
3. The pool sends email from `noreply@writenow.social` through the verified SES domain identity, which is out of the sandbox; Cognito sends through its service-linked role, so the identity needs no policy. `EMAIL_DOMAIN` in `cdk/lib/config.ts` names it for both stages.
4. The pipeline's verification steps gain read-only grants built from physical names: `cloudformation:DescribeStackResources` on the stateful stack, `dynamodb:DescribeTable` on its tables and `s3:ListBucket` on its buckets. `cdk/tests/integration/stateful.integration.test.ts` uses them.
5. `cdk/tests/unit/stacks/statefulGuard.test.ts` lists every deployed table, bucket and pool by logical id, physical name and keys, and requires `Retain`.
6. Gates: build clean; lint 0 warnings; 72 unit tests, every file at 90% or more; functional synth with zero cdk-nag findings.

### `INF-2`, 2026-12-04

1. `cdk/lib/legacyTables.ts` defines the four legacy-shaped tables once, for Test now and the Prod import in leg `INF-5`: key `id`, streams with new and old images as on the live tables, and the index set of section 3.1. Live `DocumentTable` items store `lastModifiedTimestamp` and `sentTimestamp` as numbers, so both sort keys are numeric.
2. `AccountLettersIndex` projects the list fields and `ReceiverEmailIndex` the inbox fields named there (`LETTER_LIST_FIELDS`, `LETTER_INBOX_FIELDS`); both include `body`, which only legacy letters carry, so a legacy letter's preview needs no second read. Every other index projects all attributes, as the legacy indexes do.
3. `WriteNowStateful-Test` holds `WriteNow-Account-Test`, `WriteNow-Document-Test`, `WriteNow-Stationery-Test` and `WriteNow-ScheduledShare-Test`; the stateful guard lists them.
4. Gates: build clean; lint 0 warnings; 75 unit tests, every file at 90% or more; functional synth with zero cdk-nag findings.

### `INF-3`, 2026-12-04

1. `cdk/assets/stationery/` holds the 105 images the live `StationaryTable` names, copied from `stationary-bucket` under their catalog keys. The repository copy in `docs/legacy/stationery/` lacked the `twig-crest` set and the six loose images, so it is removed.
2. `ContentUpload` uploads them to the stage stationery bucket under `stationary/` with `prune: false` and `retainOnDelete: true`, cached for one day. Prod uploads nothing until its legacy bucket is imported.
3. `WebHosting` takes `extraOrigins`. Each behavior strips its URL prefix in a CloudFront Function, because CloudFront appends the whole viewer path to the origin path: `/stationery/<key>` reaches `stationary/<key>` and `/media/qr/<file>` reaches `public/qr/<file>`. Test serves both; Prod serves `/media/qr/*` until the cutover adds `/stationery/*` and `/legacy-imports/*`.
4. The origins reference their buckets by name, and the `Bucket` construct's `cloudFrontReadPrefixes` grants read on the served prefix to CloudFront distributions of this account. A policy naming one distribution would make the stateful stack reference the app stack.
5. The local server serves `/stationery/*` from `cdk/assets/stationery/`.
6. Gates: `cdk` build clean, lint 0 warnings, 82 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings; `backend` build clean, lint 0 warnings, 75 unit tests with every file at 90% or more, 7 functional tests including `/stationery/alphabet/A.png`.

### `INF-4`, 2026-12-04

1. The `Alarm` construct alarms above a threshold, treats missing data as not breaching, and notifies `WriteNow-Alerts` on alarm and on recovery; it references the pipeline stack's topic by name.
2. Each construct adds its own alarms, so resources added by later legs are covered without a list to maintain: `Function` adds errors above 3 in 5 minutes and p95 duration above 80% of its timeout for 15 minutes; `HttpApi` adds 5xx above 5 in 5 minutes. `WriteNowApp-<Stage>` adds throttle alarms for each table of its stateful stack, and in Prod the SES bounce rate alarm, one alarm for the account's single SES reputation.
3. The dead-letter queue alarm belongs to the `Queue` construct and the Bedrock throttle alarm to the AI bundle; each arrives with the first leg that creates its resource (`docs/specs/03-backend.md`, `docs/specs/06-ai-enabled-letter-editing.md`).
4. The verification steps gain `cloudwatch:DescribeAlarms` on `WriteNow-*-<Stage>`, and `cdk/tests/integration/alarms.integration.test.ts` checks the stage's alarms and their action.
5. Pipeline execution `3a7593ab-7382-4b32-9387-1fffa74dc461` deployed legs `INF-1` and `INF-2` to Test and Prod with both verification steps green.
6. Gates: build clean; lint 0 warnings; 88 unit tests, every file at 90% or more; functional synth with zero cdk-nag findings.

### `INF-5`, 2026-12-05

1. With context `importLegacy=true`, `WriteNowStateful-Prod` synthesizes its existing resources unchanged plus the four legacy tables and three legacy buckets, and nothing else: the app stack does not see them, so the import adds no outputs or references. The tables use the one legacy definition shared with Test, so they carry the step 3 indexes, deletion protection, point-in-time recovery, on-demand billing, new-and-old-image streams, AWS owned encryption and no TTL. The buckets are imported in their live shape only: AES256 encryption without a bucket key, no versioning, public access block, ownership controls, CORS, lifecycle, website or logging, retained.
2. The live configuration was recorded on 2026-12-05 by read-only describe calls and lives in `cdk/lib/legacyBuckets.ts` (`LIVE_LEGACY`), which the unit tests compare the template against. The buckets carry only the CloudFormation tags of `WriteNowInfraStack`, which no template sets.
3. `cdk/cutover/import-mapping.json` maps each imported resource's logical id to its table or bucket name. A test fails when it differs from the stack's mapping. The same logical ids hold once `PROD_CUTOVER_COMPLETE` is set, when Prod manages the tables and buckets: the buckets then get the project bucket shape with legacy public read, which leg `INF-8` narrows. The stationery bucket becomes the stage's stationery bucket, read by CloudFront under `stationary/`.
4. Gates: `cdk` build clean, lint 0 warnings, every file at 90% or more, functional synth with zero cdk-nag findings both as deployed and with `importLegacy=true`.

### `INF-6`, 2026-12-05

1. `npm run cutover -- <step>` in `cdk/` runs one of the thirteen steps of section 7.1 by name. A step refuses to start before its predecessor completes, records its result in the git-ignored `cdk/cutover/state.json`, and does nothing when run again, except `preflight` and `verify`, which only read and run every time. Every mutating call waits for the owner to type the step's name after a list of what it will change. The AWS clients use the project profile.
2. The steps: `preflight` reads the four tables (key, billing, stream, point-in-time recovery, item counts), the three buckets, their `Retain` policies in `WriteNowInfraStack` and both Prod stacks. `backup` creates `cutover-<table>-<date>` backups and writes each bucket's object listing under `cutover/` in the attachments bucket. `indexes` adds the four indexes one at a time from the shared table definition, waiting for each to be `ACTIVE`, then turns on deletion protection. `maintenance` keeps `index.legacy.html` and invalidates the legacy distribution. `export-catalog` writes any stationery item whose key or tier differs from the repository catalog, then stops for review. `retain-policies` deletes, unexecuted, any change set that does more than set `Retain` on the three bucket policies. `delete-legacy-api` and `delete-legacy-web` delete the legacy stacks, the latter retaining `writenow.social`. `import` runs the resource import with `cdk/cutover/import-mapping.json`. `cutover-flag` commits the flag, pushes and follows the pipeline. `domain` waits for both names to answer. `migrate-users` finds `WriteNowPrototypeUserPool` and invokes the job with its id, printing account ids only. `verify` runs the read-only suite against Prod and loads legacy letter URLs and QR images.
3. Reading every stack resource pages through `ListStackResources`, because `DescribeStackResources` stops at 100 and the legacy API stack holds more; the first run of the preflight against Prod found this.
4. Gates: `cdk` build clean, lint 0 warnings, every file of `lib/` and `cutover/` at 90% or more with each step's AWS calls mocked, functional synth with zero cdk-nag findings. Integration: `CUTOVER_PREFLIGHT=1 npm run test:integration` in `cdk/` ran the preflight read-only against Prod on 2026-12-05 and passed: 6 accounts, 78 letters, 105 stationery items and no scheduled shares, every legacy table and bucket retained, and both Prod stacks complete. The pipeline's Prod verification role cannot read the legacy stack, so the pipeline skips this test.

### `INF-6` amendment, 2026-12-05

1. The owner chose to tell migrated users about the move only after launch. Step 12 creates and links every verified legacy user silently: no pool message and no email. Step 14, `notify-users`, sends "WriteNow has a new home" once per migrated user when the owner runs it. The pool no longer sends a reset code at migration; a user who arrives first chooses a password with "Forgot password", which the sign-in page points to after a failed attempt.
2. Gates: `backend`, `cdk` and `web-app` build clean, lint 0 warnings, every file at 90% or more; functional tests pass in every package, including the local migration running silently and then emailing once.

### `INF-7`, 2026-12-05

1. The owner ran the cutover with steps 1 to 13; `writenow.social` and `api.writenow.social` serve the new Prod stacks, and step 14 waits for the owner. Preflight counted 6 accounts, 78 letters, 105 stationery items and no scheduled shares. Step 2 took `cutover-<table>-2026-12-05` backups and listed 109, 1413 and 19 objects in the three buckets. Step 12 linked five legacy users silently and skipped two.
2. Step 6 sends the legacy template through the Prod attachments bucket, because it is past the 51,200 byte inline limit, and restates the stack's asset parameters with their previous values. Step 8 names the stack by its path under the pipeline's `Delivery` stage.
3. The Prod deploy of step 9 found the three retained legacy bucket policies still attached, and a bucket holds one policy. They were saved and removed before the retry, and the stateful stack now owns the buckets' policies. The same deploy found `writenow.social` still held by the legacy distribution, so step 10 ran before Prod's domain attached, and step 11's deploy attached it. The step treats a name without a record as not answering.
4. Steps 9 and 11 follow the pipeline run they start by its id, through the watcher's `--execution` option. Prod verification lists every bucket in the stateful stack, the imported legacy ones included.
5. The maintenance page stood from step 4 until step 11, about 80 minutes, longer than the planned 30. Between steps 10 and 11, about 30 minutes, `writenow.social` answered nothing, because the legacy distribution and record were gone before the new ones attached.
6. Checks: the read-only integration suites pass against Prod, a legacy public letter renders on its stationery in its font at `/view/<id>`, and legacy public letters answer from `GET /v1/public/letters/{id}`.
7. One legacy account stored its email with a capital letter, and `EmailIndex` matches exactly, so step 12 skipped its verified user. The account's email is now lowercase like every other, and a second run of the job without `notify` linked it. No other account or recipient email holds a capital.
8. The owner chose to send the "new home" email to their own address first, by one `AccountMigrated` event with `migrationNotifiedAt` set on that account, so step 14 sends to the other migrated users only.
