# Legacy System Analysis

Status: Reference, 2026-12-01. Describes the WriteNow system on `master` at commit `b6ee8d1` and the AWS resources deployed in account profile `writenow`, as inspected read-only on 2026-12-01. The rewrite specs in `docs/specs/` replace every line of this code; this file is the source they cite for current behavior, data shapes and defects.

## 1. Repository on `master`

| Directory | Contents | Rewrite destination |
|---|---|---|
| `infra/` | CDK v1 (1.80.0) app, stack `WriteNowInfraStack`: four DynamoDB tables, three S3 buckets, two REST APIs, 21 Lambda functions on Node.js 12, SNS topic, three SQS queues with DLQs, a daily EventBridge rule | `cdk/` (`docs/specs/01-baseline-infra.md`, `docs/specs/02-infrastructure.md`) |
| `backend-service/` | JavaScript Lambda code on `aws-sdk` v2 with callbacks: controllers, services, DAOs; no tests | `backend/` (`docs/specs/03-backend.md`) |
| `web-app/` | Create React App (`react-scripts` 5), class components, MUI v4 and v5 side by side, Amplify JS v5, a SAM template for hosting (`WriteNowWebInfra`) | `web-app/` (`docs/specs/04-web-app.md`) and `cdk/` |
| `email-templates/` | SES template HTML and JSON, uploaded by hand | `docs/legacy/email-templates/`; replaced by code-rendered email in `backend/` |
| `stationery/`, `logos/`, `WriteNow-logos/`, `web-app/src/img/` | Stationery source PNGs, brand marks (colors `#0E67B4` and `#F7F3E8`, font League Gothic Italic), marketing images | `cdk/assets/stationery/` (the 105 catalog images, taken from `stationary-bucket` by leg `INF-3`), `docs/legacy/brand/`, `docs/legacy/web-images/` |

## 2. Deployed Resources

### 2.1 CloudFormation Stacks

| Stack | Created by | Last update | Holds |
|---|---|---|---|
| `WriteNowInfraStack` | `infra/` (CDK v1) | 2023-04-26 | Tables, three buckets, APIs, Lambdas, queues, topic, schedule rule |
| `WriteNowWebInfra` | `web-app/template.yaml` (SAM) | 2023-01-08 | Bucket `writenow.social`, a CloudFront distribution with an origin access identity, ACM certificate for `writenow.social`, Route 53 `A` alias record |
| `CDKToolkit` | `cdk bootstrap` | 2022-12-17 | Bootstrap bucket and roles, qualifier `hnb659fds` |

### 2.2 Stateful Resources

| Resource | Kind | Owner | Deletion policy | Size on 2026-12-01 |
|---|---|---|---|---|
| `AccountTable` | DynamoDB, key `id`, GSI `UsernameIndex` (`username`), stream new and old images, PITR | `WriteNowInfraStack` | `Retain` | 6 items |
| `DocumentTable` | DynamoDB, key `id`, GSI `AccountIdIndex` (`accountId`), stream, PITR | `WriteNowInfraStack` | `Retain` | 78 items |
| `StationaryTable` | DynamoDB, key `id`, stream, PITR | `WriteNowInfraStack` | `Retain` | 105 items |
| `ScheduledUpdateTableV2` | DynamoDB, key `id`, GSIs `ScheduledDateIndex` (`dateField`) and `AccountIdIndex`, stream, PITR | `WriteNowInfraStack` | `Retain` | 0 items |
| `stationary-bucket` | S3, public read, images under `stationary/<key>` | `WriteNowInfraStack` | `Retain` | 109 objects |
| `write-now-qr-code-bucket` | S3, public read, QR PNGs linked from sent emails | `WriteNowInfraStack` | `Retain` | Not counted |
| `write-now-import-letter-bucket` | S3, public read, imported letter photos linked from documents (`imageUrl`) | `WriteNowInfraStack` | `Retain` | Not counted |
| `writenow.social` | S3, private, web build behind CloudFront | `WriteNowWebInfra` | None (CloudFormation default `Delete`) | Build output only |
| `write-now-email-images-bucket` | S3, email template icons | Created by hand | Not in a stack | Not counted |
| `write-now-support-email-bucket` | S3, inbound support mail | Created by hand | Not in a stack | Not counted |
| `WriteNowPrototypeUserPool` | Cognito, email alias, username is the email local part, deletion protection off, triggers on the three auth Lambdas | Created by hand | Not in a stack | 7 users |
| Hosted zone `writenow.social` (`Z04105073OCGYXR1QZ3PF`) | Route 53: apex `A`, `MX`, three DKIM `CNAME`s, ACM validation `CNAME`, `support` `MX` and `TXT` | Created at registration | Not in a stack | 10 record sets |
| SES | Domain identity `writenow.social` and three address identities, production access on, templates `ShareLetterViaUrlConfirmation`, `ShareLetterViaSecretCodeConfirmation`, `SharePrivateLetterViaQrCodeConfirmation`, `ReceiverShareLetterNotification`, active receipt rule set `ForwardEmailWriteNowDomain` (support mail to SNS and S3) | Created by hand | Not in a stack | |

### 2.3 Data Shapes

`DocumentTable` items carry `id`, `accountId`, `authorizationReferenceId` (Cognito sub), `title`, `body` (plain text), `fontFamily`, `stationaryId` (a full S3 URL), `type` (`DOCUMENT` on all 78 items), `authorization` (`PRIVATE` 72, `PUBLIC` 6), `createdTimestamp`, `lastModifiedTimestamp`, and optionally `sentTimestamp` (71), `receiverEmail` (70), `shareType` (`URL` 34, `SECRET_KEY` 26, `QR_CODE` 3, `IMPORT` 1, absent 14), `lockStatus` (`LOCKED` 26), `letterCode` (26, five hex characters), `imageUrl` (6), `notifyReceiver` (`true` 17, and on 2 items the string `function () { [native code] }`). Timestamps are epoch milliseconds stored as DynamoDB numbers.

`AccountTable` items carry `id` (the account id used everywhere), `username`, `email`, `membershipType` (`FREE`), `createdTimestamp`, `authenticationReferenceId` (Cognito sub) and `emailPreferences` (`"true"` or `"false"` as strings).

`StationaryTable` items carry `id`, `membershipTier` (`FREE` on all 105), `createdTimestamp` (a string) and `stationaryKey`, a path under `stationary/` in `stationary-bucket`. Keys fall in folders `alphabet` (26), `valentines-2022` (30), `spring-2022` (26), `for-lexie` (11), `twig-crest` (6) and six loose files, with mixed `.png` and `.PNG` extensions.

`ScheduledUpdateTableV2` items carry `id` (the letter id), `accountId`, `authorization`, `shareType`, `receiver`, `dateField` (`MM/DD/YYYY`) and `notifyReceiver`.

## 3. Features

| Feature | Behavior on `master` |
|---|---|
| Sign up and sign in | Amplify `Auth.signIn` with the email local part as username, Cognito triggers create the `AccountTable` record and add `accountId` and `createdTimestamp` claims to the id token |
| Welcome letter | Post-confirmation writes a public letter from a hardcoded WriteNow account to the new user |
| Write a letter | Title, plain-text body, one font from 218 Google Fonts, one stationery image; autosave every 20 seconds |
| My letters, inbox | Letters owned by the account (GSI query); letters received by email address (full table scan with a filter) |
| Share | URL (public or private link), secret code (letter locked until the receiver enters a five character code), QR code (QR image emailed to the author), optional email to the receiver |
| Unlock | Receiver enters the code; full table scan with a filter on email and code |
| Import | Upload a photo of a paper letter; Rekognition `DetectText` lines become the body |
| Scheduled shares | A share stored for a date; a daily rule queues that day's shares |
| Account | Email preference toggle |
| Stationery page | Browse stationery and start a letter from one |
| Public view | `/view/<id>` for public letters, `/letters/<id>` for private ones |

## 4. Defects Found in the Code

| Id | Defect | Effect |
|---|---|---|
| `L-1` | `getDocumentForAccountId`, `_getDocumentForAccountIdOrReceiver` and `getLetterById` call their callback twice: once with `"Document Not Found"`, then again with the document | Any signed-in user who knows a letter id can save over, delete or share another user's letter, and the save rewrites `accountId` to the caller. The public endpoint returns private letters. |
| `L-2` | The share confirmation consumer reads `OldImage.sentTimestamp.N` without a guard, throws, and the SQS redelivery repeats an email that was already sent | Issue #113: an endless loop of confirmation emails |
| `L-3` | `putDocument` calls `createdTimestamp.toString()`; the editor sends `createdDate`, which is undefined for an existing letter | Issue #112: saves and shares fail on some letters |
| `L-4` | Every save and unlock rewrites the whole item from client fields | Issues #97 and #108: attributes are lost; `notifyReceiver` stored a function's source text |
| `L-5` | `processScheduledUpdateQueue` passes its callback in the `notifyReceiver` position of `shareDocument` | Every scheduled share throws after the share is written, and the scheduled record is never deleted |
| `L-6` | The scheduled poller runs at `rate(1 day)` and matches a `MM/DD/YYYY` string in UTC | Shares land at an arbitrary hour on the UTC date, not the author's date |
| `L-7` | Inbox and unlock use `Scan` without pagination | Results silently truncate past 1 MB of table data |
| `L-8` | `deleteScheduledUpdate` error path references undefined `accountId` and `documentId` | A `ReferenceError` hides the original failure |
| `L-9` | Username is the email local part | `sam@a.com` and `sam@b.com` cannot both sign up |
| `L-10` | Errors return HTTP 200 with a string body, or 500 with a string | Issue #46: clients cannot tell failure from success |
| `L-11` | Secret codes are five hex characters from a UUID | About one million combinations, no attempt limit |
| `L-12` | Buckets and objects are public read; CORS allows every origin | Imported letter photos are world readable by URL |
| `L-13` | The editor's "last saved" time comes from local state, not the server response | Issue #105 |
| `L-14` | Runtimes and libraries are end of life: Node.js 12, `aws-sdk` v2, CDK v1, Create React App | Lambdas cannot be updated in place; no security patches |
| `L-15` | No automated tests, no pipeline, manual deploys with `aws s3 sync` | Every change reaches users untested |

## 5. Open Issues

Each open issue on 2026-12-01 and where the rewrite handles it.

| Issue | Title | Handled by |
|---|---|---|
| #113 | Share Letter confirmation infinite loop | `docs/specs/03-backend.md` section 2.6, idempotent notifications |
| #112 | Share Letter failing on some letters | `docs/specs/03-backend.md` section 2.2, validated partial updates |
| #109 | Wes feedback updates | `docs/specs/04-web-app.md` sections 2.1, 2.4 and 2.8 |
| #108 | Patch method for documents | `docs/specs/03-backend.md` section 2.2, `PATCH /v1/letters/{id}` |
| #106 | Notify the author when a letter is opened | `docs/specs/03-backend.md` section 2.7, read receipts |
| #105 | Last saved time is wrong | `docs/specs/04-web-app.md` section 2.5 |
| #104 | Stationary to Stationery | Every spec uses "stationery"; legacy physical names keep their spelling |
| #103 | Etsy shop link | Not built: the Etsy shop is being retired; the issue can be closed |
| #102 | Stop stationery downloads | `docs/specs/04-web-app.md` section 2.6, CSS background rendering and CloudFront delivery |
| #101 | Show lock status and secret code | `docs/specs/04-web-app.md` section 2.7 |
| #99 | Stationery page | `docs/specs/04-web-app.md` section 2.6 |
| #98 | Stationery loading spinner | `docs/specs/04-web-app.md` section 2.5 |
| #96 | Error and success colors | `docs/specs/04-web-app.md` section 2.2, design tokens |
| #95 | Statistics on the home page | `docs/specs/04-web-app.md` section 2.1 |
| #93 | Users upload stationery | Not in the rewrite; stays open as a backlog item |
| #79 to #89 | Seasonal stationery sets | Not in the rewrite; each set is added later as Premium data files (`docs/specs/03-backend.md` section 2.4, `docs/specs/05-premium-experience-with-transaction.md` section 2.3) |
| #76 | Operational metrics | `docs/specs/02-infrastructure.md` section 6, alarms; `docs/specs/09-admin-features.md`, console |
| #73 | Weekly statistics email | `docs/specs/03-backend.md` section 2.10 |
| #62 | Show password button | `docs/specs/04-web-app.md` section 2.3 |
| #56 | Notify receiver checkbox | `docs/specs/03-backend.md` section 2.5 |
| #49 | Collect first and last name | `docs/specs/03-backend.md` section 2.1 |
| #46 | Consistent error object | `docs/standards/coding-conventions.md` section 3, applied in `docs/specs/03-backend.md` |
| #44 | Block users | `docs/specs/03-backend.md` section 2.8 |
| #18 | Folders | `docs/specs/03-backend.md` section 2.9 |

## 6. Data Model and Access Pattern Review

A review of every legacy table and access path against growth, done 2026-12-01. Ratings: Sound (keep as is), Fixed (the rewrite changes it), Accepted (kept by decision, with its limit stated).

### 6.1 What Holds Up

| Area | Rating | Why |
|---|---|---|
| UUID partition keys on every table | Sound | Writes spread evenly; no hot partition at any size |
| On-demand billing, point-in-time recovery, streams | Sound | Cost follows use; PITR covers mistakes; streams are kept so no ARN changes |
| Epoch millisecond number timestamps on letters and accounts | Sound | Sortable and usable as index sort keys (the rewrite's new indexes depend on it) |
| Letters keyed by `id` and fetched by `GetItem` for view, edit, share | Sound | Constant time at any table size |
| One table per bounded area for the legacy entities | Sound | Clear ownership; the new Library table holds every new entity in a single-table design |

### 6.2 Findings

| Id | Access pattern | Problem as it grows | Rating | Resolution |
|---|---|---|---|---|
| `DM-1` | Inbox: `Scan` of `DocumentTable` filtered on `receiverEmail` | Reads the whole table per inbox load; cost and latency grow with every letter anyone writes, and results silently stop at 1 MB (`L-7`) | Fixed | `ReceiverEmailIndex` (`receiverEmail`, `sentTimestamp`), paginated (`docs/specs/03-backend.md` section 2.12) |
| `DM-2` | Unlock: `Scan` filtered on email and code | Same full-table read on every attempt, and unlimited attempts (`L-11`) | Fixed | Unlock by letter id with `GetItem`, rate limited |
| `DM-3` | My letters: `AccountIdIndex` with no sort key and projection `ALL` | No server-side order or pagination; every list reads every letter's full body; and every autosave writes a second full copy of the item into the index, doubling write cost on the hottest path | Fixed | `AccountLettersIndex` (sort `lastModifiedTimestamp`, `INCLUDE` list fields only); `AccountIdIndex` removed by `INF-9` |
| `DM-4` | Letter item size: full `body` rewritten on every save, plus the new structured `content` | The item size counts toward DynamoDB's 400 KB limit and every save is billed per KB; storing text twice halves the headroom | Fixed | Text stored once in `content`, with a 200 character `preview`; legacy `body` dropped at first edit; content capped at 100,000 characters |
| `DM-5` | Every write was a whole-item `PutItem` from client fields | Lost attributes and type corruption (`L-3`, `L-4`); last writer wins between two tabs | Fixed | Partial `UpdateItem` with a `revision` condition |
| `DM-6` | Account lookup by `username` (email local part) | Collisions between different domains (`L-9`); the index no longer matches how anyone signs in | Fixed | `EmailIndex` and `AuthReferenceIndex`; `UsernameIndex` is kept unused |
| `DM-7` | Account creation without a uniqueness guard on email | A global secondary index cannot enforce uniqueness, so two concurrent first sign-ins could create two accounts for one email | Fixed | Email claim item written in the same transaction as the account (`docs/specs/03-backend.md` section 2.1) |
| `DM-8` | Stationery list: `Scan` of `StationaryTable` on every editor load | Small today (105 items) but a full read per page view | Fixed | Catalog served from the data files bundled in the Lambda; the table is written for compatibility only |
| `DM-9` | Scheduled shares: `ScheduledDateIndex` on a `MM/DD/YYYY` string, polled daily | Every share for a date lands in one index partition, the date string ignores time zones (`L-6`), and the poller scans a day at a time | Fixed | One EventBridge Scheduler schedule per share; the index is kept unused |
| `DM-10` | Stream fan-out: every `DocumentTable` change went through a Lambda that guessed intent from old and new images | Every autosave produced an event; malformed images broke the consumer and retries resent email (`L-2`) | Fixed | Services publish explicit domain events; nothing reads the streams |
| `DM-11` | Share state stored on the letter item | One recipient per letter; sharing again replaces the earlier recipient, who loses access | Accepted | Kept by the owner's decision; the clients warn before replacing a recipient (`docs/brief.md` Clarifications "Data Model" 1) |
| `DM-12` | Inbox keyed on the recipient's email address | A person who changes their email loses letters sent to the old address | Accepted | Email change is not offered; a later change would add an address history to the account |
| `DM-13` | Running totals in one item, `STATS#TOTAL` | A single item accepts about 1,000 writes per second | Accepted | Orders of magnitude above WriteNow's traffic; sharded counters are added if letter writes approach that rate |
| `DM-14` | `authorizationReferenceId` (legacy Cognito sub) copied onto every letter | Becomes stale when users move to the new pool | Accepted | Ignored by new code; ownership is `accountId` only |

## 7. Pre-Rewrite Backup

Taken 2026-12-01 with the AWS CLI and the `writenow` profile, before any rewrite leg ran.

| Data | Backup | Verified |
|---|---|---|
| `AccountTable`, `DocumentTable`, `StationaryTable`, `ScheduledUpdateTableV2` | On-demand DynamoDB backups named `pre-rewrite-<table>-2026-12-01`, which survive deletion of their table | Status `AVAILABLE`, sizes equal to the tables |
| The same four tables | Point-in-time exports in DynamoDB JSON to bucket `write-now-backup-20261201-<account>` under `dynamodb-exports/<table>/` | All four exports `COMPLETED` |
| `stationary-bucket`, `write-now-email-images-bucket`, `write-now-import-letter-bucket`, `write-now-qr-code-bucket`, `write-now-support-email-bucket`, `writenow.social` | Copied to the same bucket under `s3/<bucket>/` | Object counts and byte totals equal; the three zero-byte folder markers in `stationary-bucket` are not copied |

The backup bucket is private (public access blocked), versioned, encrypted with S3 managed keys, tagged `Purpose=pre-rewrite-backup`, and outside every stack. It is not deleted by any leg.
