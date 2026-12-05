# Backend

Status: Draft, 2026-12-01.

This spec rewrites every backend feature of WriteNow in `backend/` as TypeScript on Node.js 22: accounts, letters with a structured rich text format, the stationery and font catalogs, every share mode, unlock, scheduled shares, notifications, read receipts, folders, safety (block and report), photo import, uploads, public letters, admin and statistics. It fixes every defect in `docs/legacy/README.md` section 4, works against the legacy tables and items unchanged, and runs end to end on the local server before any AWS resource exists.

Related: `docs/brief.md` Clarifications "Identity" 1 to 3, "Letters and Sharing" 1 to 6, "Premium" 1 to 3; `docs/specs/02-infrastructure.md` sections 2 and 3; `docs/specs/05-premium-experience-with-transaction.md`; `docs/legacy/README.md`.

## 1. Scope

1. Bundles `public`, `accounts`, `letters`, `schedules` and `safety`, and the asynchronous controllers `notifications` (queue), `scheduledShare` (schedule), `weeklyStats` (schedule) and `migrateUsers` (direct invocation).
2. The letter content model shared with `web-app/` and `mobile-app/`.
3. Capabilities: storage, blobs, email, events, scheduler, OCR, identity provider.
4. Unit, functional and integration tests for every route and controller.
5. Not in this spec: entitlement rules and the monthly cap (`docs/specs/05-premium-experience-with-transaction.md`, which these services call through `EntitlementService`), AI routes (`docs/specs/06-ai-enabled-letter-editing.md`), push notifications and devices (`docs/specs/08-push-notifications.md`), the `admin` bundle, runtime configuration and the admin console (`docs/specs/09-admin-features.md`).
6. Every limit in this spec (shares, uploads) is the default of a runtime setting read through `ConfigService` (`docs/specs/09-admin-features.md` section 2.4), and every gated feature checks its feature switch there.

## 2. Behavior

### 2.1 Accounts and Identity

1. Every route except public ones takes a Cognito ID token for the stage's `web` or `ios` client. `resolveCaller` reads `sub`, `email`, `email_verified` and `cognito:groups` from the authorizer claims.
2. Account provisioning runs on every authenticated request through `AccountService.resolve(caller)`, cached per Lambda instance for 5 minutes:
   1. Find the account by `authenticationReferenceId = sub` (`AuthReferenceIndex`). Found: done.
   2. Otherwise, with `email_verified` true, find the account by lowercase `email` (`EmailIndex`). Found: set `authenticationReferenceId` to `sub` and `linkedAt` to now, conditional on `authenticationReferenceId` still holding its old value. Done.
   3. Otherwise create the account (`id` a new UUID, `username` and `email` the lowercase email, `membershipType` `FREE`, `emailPreferences` `"true"`, `createdTimestamp` now) in one DynamoDB transaction with the email claim item `EMAIL#<email>` / `CLAIM` in the Library table, conditional on the claim not existing, so two concurrent first requests cannot create two accounts for one email; the losing request re-reads and links. Then write the welcome letter from the system account (`WRITENOW_SYSTEM_ACCOUNT_ID`) to the new user. The migration job and the cutover write claim items for every existing account.
3. `GET /v1/me` returns the account, its entitlement summary and preferences. `PATCH /v1/me` updates `firstName`, `lastName` (each 1 to 50 characters, optional), email preferences `emailOnShareConfirmation`, `emailOnReceived`, `emailOnOpened` (booleans, default true), push preferences (`docs/specs/08-push-notifications.md` section 2.4), and `termsAcceptedVersion` (the version of the Terms of Use the user accepted, a date string such as `2026-12-01`). `GET /v1/me` returns `currentTermsVersion`; a client whose account holds an older version shows the Terms screen before anything else. The legacy `emailPreferences` string maps to all email preferences at read and is written alongside them.
4. The migration job `migrateUsers` lists the legacy pool's users, and for each user with a verified email that has no user in the stage pool: creates the user with `email_verified` true and no message from the pool, sets a random permanent password, and links the account as in rule 2.2, setting `migratedAt`. It sends no email by default: a migrated user who arrives first signs in by choosing a password with "Forgot password", which the sign-in page points to after a failed attempt. Run with `notify`, it publishes `AccountMigrated` for every migrated account without `migrationNotifiedAt` and sets it, so each user receives the email "WriteNow has a new home", which points to "Forgot password", once. It is idempotent and logs account ids only.
5. `DELETE /v1/me` deletes the account: its authored letters, their scheduled shares and schedules, its Library items, its uploads, its devices, the Cognito user, and finally the account record. Letters other people sent to the user stay with their authors. The deletion is confirmed in the request body with `{ "confirm": "DELETE" }`.

### 2.2 Letters

1. A letter belongs to one account (`accountId`). Its author can read, update and delete it. Its recipient (verified email equal to `receiverEmail`, letter sent, not removed by moderation) can read it. A `PUBLIC` letter can be read by anyone through the public route. Every other caller gets `404 NOT_FOUND`, never `403`, so letter ids cannot be probed. This replaces the legacy ownership checks (defect `L-1`).
2. `POST /v1/letters` creates a draft from `title`, `content`, `fontFamily`, `stationeryKey` and optional `folderId`. Creation calls `EntitlementService.consumeLetterCredit(account)`, which rejects with `402 LETTER_LIMIT_REACHED` when a Free account has used its monthly letters.
3. `PATCH /v1/letters/{id}` updates only the fields present (`title`, `content`, `fontFamily`, `stationeryKey`, `folderId`) with a DynamoDB update expression, never a whole-item put (defects `L-3`, `L-4`). The request carries `expectedRevision`; a mismatch returns `409 REVISION_CONFLICT` with the current revision. Every successful update increments `revision` and sets `lastModifiedTimestamp` from the server clock, and the response returns both, which the editor displays as the saved time (issue #105).
4. Legacy items without `revision` are revision 0. Legacy items without `content` are served with `content` derived from `body`: one paragraph per blank-line-separated block, line breaks kept. The first update stores `content` and `contentVersion`.
5. Every update writes `preview`, the first 200 characters of the plain text of `content`. New code never writes `body`; legacy items keep theirs until their first edit removes it, so a letter's text is stored once and autosave writes stay small.
6. `GET /v1/letters` queries `AccountLettersIndex` (partition `accountId`, sort `lastModifiedTimestamp`, projecting only list fields) newest first, 50 per page, optionally filtered by `folderId` (`none` for unfiled), and returns title, preview (from `preview`, or the first 200 characters of a legacy `body`), stationery, font, share state and folder, without reading any letter's content. `GET /v1/letters/{id}` returns the full letter with presigned URLs for its images.
7. `DELETE /v1/letters/{id}` deletes the letter, its scheduled share and schedule, its read receipts, and its uploads not referenced by another letter.

### 2.3 Letter Content

`models/api/letterContent.ts` defines the document both clients render. Version 1:

| Node | Fields |
|---|---|
| `doc` | `version: 1`, `blocks: Block[]` (1 to 500) |
| `paragraph` | `align` (`LEFT`, `CENTER`, `RIGHT`), `runs: Run[]` |
| `heading` | `level` (1 or 2), `align`, `runs` |
| `list` | `style` (`BULLET`, `NUMBER`), `items: Run[][]` (1 to 100) |
| `closing` | `runs`, rendered right-aligned with extra top spacing as the signature block |
| `image` | `attachmentId`, `alt` (0 to 200 characters), `size` (`SMALL`, `MEDIUM`, `FULL`) |
| `Run` | `text` (1 to 5,000 characters), `bold`, `italic`, `underline`, `strike` (booleans), `size` (`SMALL`, `NORMAL`, `LARGE`, `TITLE`), `color` (an ink key: `INK_BLACK`, `INK_BLUE`, `INK_NAVY`, `INK_RED`, `INK_GREEN`, `INK_BROWN`, `INK_PURPLE`, `INK_GRAY`), `font` (a font family from the catalog, overriding the letter's font) |

1. A letter's `content` holds at most 100,000 characters of text and 20 images. Larger content returns `400 VALIDATION_ERROR`.
2. Unknown node types, marks or ink keys fail validation; clients never store HTML.
3. The ink key to color mapping lives in `models/api/inkPalette.ts`, so both clients render the same colors.

### 2.4 Stationery and Fonts

1. The stationery catalog is one JSON file per design in `backend/data/stationery/<id>.json`: `id`, `key` (path under `stationary/`), `name`, `category`, `tier` (`FREE` or `PREMIUM`), `orientation` (`PORTRAIT`, `LANDSCAPE`), `sortOrder`. The first files are exported from the Prod `StationaryTable` (leg `BE-3`), keeping each legacy `id` and `stationaryKey`; categories come from the key's folder.
2. A custom resource writes the catalog to the stage's stationery table on deploy with a version from the content hash. It upserts and never deletes, and writes `membershipTier` equal to `tier` for legacy readers.
3. `GET /v1/stationery` (public) returns the catalog bundled into the Lambda from the data files, grouped by category in `sortOrder`, with image paths `/stationery/<key>`. No request scans the stationery table; the table is written for legacy compatibility only.
4. The font catalog is one JSON file per family in `backend/data/fonts/<slug>.json`: `family`, `slug`, `category` (`HANDWRITING`, `SCRIPT`, `DISPLAY`, `SERIF`, `SANS`), `file` (`/fonts/<slug>.woff2`). It holds the 219 families of the legacy editor, whose list named 220 with `Merienda One`, now published as `Merienda`; a stored `Merienda One` renders as `Merienda`. `GET /v1/fonts` (public) returns it.
5. A letter's `stationeryKey` resolves from its legacy `stationaryId` URL when absent, by taking the path after `stationary/`.

### 2.5 Sharing

1. `POST /v1/letters/{id}/share` takes `mode` (`LINK`, `SECRET_CODE`, `QR_CODE`), `visibility` (`PUBLIC`, `PRIVATE`), `receiverEmail` (required for `PRIVATE` and `SECRET_CODE`), and `notifyReceiver`.
2. The share sets `receiverEmail` (lowercase), `authorization`, `shareType` (`URL`, `SECRET_KEY`, `QR_CODE`, the legacy values), `sentTimestamp` and `shareEventId` (a new UUID) in one conditional update, and publishes `LetterShared`.
3. `SECRET_CODE` generates an 8 character code from the alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` with a cryptographic generator, sets `lockStatus` `LOCKED`, and returns the code to the author. Legacy five character codes keep working.
4. `QR_CODE` generates a PNG of the letter URL, stores it at `public/qr/<letterId>-<shareEventId>.png` in the attachments bucket, and returns its `/media/qr/` URL.
5. Letter URLs are `https://<site>/view/<id>` for `PUBLIC` and `https://<site>/letters/<id>` for `PRIVATE`, the legacy paths.
6. A letter has one recipient. Sharing it again replaces the recipient and share settings and publishes a new `LetterShared`.
7. A share to a recipient who blocked the author succeeds for the author, and the letter never appears in that recipient's inbox and sends them nothing (section 2.8).
8. An account shares at most 50 times per day; the 51st returns `429 RATE_LIMITED`.
9. Sharing a letter that already has a recipient returns the current recipient in the share preview, and the clients warn that the earlier recipient loses access before the author confirms.

### 2.6 Notifications

1. Services publish domain events (`LetterShared`, `LetterOpened`, `ReportFiled`, `AccountMigrated`) through the `EventPublisher` capability. In AWS it publishes to SNS topic `WriteNow-Events-<Stage>`, which feeds SQS queue `WriteNow-Notifications-<Stage>`. Nothing reads DynamoDB streams.
2. The `notifications` controller parses each message with zod and sends, per event:

| Event | Email |
|---|---|
| `LetterShared` | Share confirmation to the author with the link, code or QR image, when `emailOnShareConfirmation`; letter notification to the recipient when `notifyReceiver` and the recipient has not blocked the author |
| `LetterOpened` | Author, when `emailOnOpened` |
| `ReportFiled` | `support@writenow.social` |
| `AccountMigrated` | The user, "WriteNow has a new home" |

The same events drive push notifications (`docs/specs/08-push-notifications.md`), from the same queue and with the same idempotency.

3. Each send first writes `NOTIFY#<eventId>` / `<channel>#<target>` to the Library table with a condition that it does not exist; an existing item skips the send. Retries never send twice (issue #113, defect `L-2`). The items expire after 30 days.
4. A message fails after 3 receives and moves to the dead-letter queue, which alarms.
5. Emails render from TypeScript templates in `service/notifications/email/templates/` as HTML and text, with the WriteNow brand, the letter title, the action link and a link to email preferences. They are sent with SES v2 from `noreply@writenow.social`, reply-to `support@writenow.social`.

### 2.7 Read Receipts

1. When a signed-in recipient first loads a letter's body, the service writes `LETTER#<id>` / `READ#<accountId>` with `readAt`, conditional on absence, and publishes `LetterOpened` once.
2. Anonymous reads of a `PUBLIC` letter increment `openCount` on the letter; they publish no event.
3. `GET /v1/letters/{id}` returns `readAt` of the recipient and `openCount` to the author.

### 2.8 Safety

1. `POST /v1/blocks` with `accountId` or `letterId` blocks the letter's author for the caller; `GET /v1/blocks` lists blocks with the blocked author's name or email; `DELETE /v1/blocks/{accountId}` removes one.
2. The inbox and notifications exclude letters from blocked authors. A blocked author sees no difference.
3. `POST /v1/reports` takes `letterId`, `reason` (`HARASSMENT`, `SPAM`, `SEXUAL_CONTENT`, `HATE`, `SELF_HARM`, `OTHER`) and `details` (0 to 500 characters). The letter is hidden from the reporter's inbox at once, and `ReportFiled` emails support.
4. `ReportService` lists open reports and resolves one, through the admin console (`docs/specs/09-admin-features.md` section 2.6), as `DISMISSED`, `LETTER_REMOVED` (sets `moderationStatus` `REMOVED` on the letter, which hides it from recipients and the public route) or `ACCOUNT_SUSPENDED` (also disables the author's Cognito user).

### 2.9 Folders

1. `GET`, `POST /v1/folders`, `PATCH`, `DELETE /v1/folders/{id}` manage folders: `name` 1 to 60 characters, at most 100 folders per account, one level deep.
2. A letter is moved with `PATCH /v1/letters/{id}` `folderId`. Deleting a folder moves its letters to unfiled.
3. The inbox has no folders.

### 2.10 Scheduled Shares and Statistics

1. `POST /v1/letters/{id}/schedule` takes the share request of section 2.5 plus `sendAt` (ISO 8601 local date and time) and `timeZone` (IANA). `sendAt` is 15 minutes to 1 year ahead. It writes the `ScheduledUpdateTableV2` item keyed by the letter id and creates an EventBridge Scheduler one-time schedule `WriteNow-Share-<letterId>` with that time zone, which deletes itself after running (defect `L-6`).
2. The `scheduledShare` controller re-reads the item, performs the share of section 2.5 as the author, and deletes the item. A missing item (cancelled) is a no-op. A letter deleted meanwhile deletes the item (defect `L-5`).
3. `GET /v1/scheduled-shares` lists the caller's pending shares; `DELETE /v1/scheduled-shares/{letterId}` cancels one and deletes its schedule.
4. Services increment daily counters (`STATS#<yyyy-mm-dd>`: letters created, shared, opened, accounts created) and the running total `STATS#TOTAL` with atomic `ADD`. Cutover seeds the total from the table counts.
5. `GET /v1/stats` (public) returns `lettersWritten` and `lettersShared` totals, cached 1 hour (issue #95). The `weeklyStats` schedule emails the last 7 days' counters and the Premium count to the alert address every Monday at 13:00 UTC (issue #73).

### 2.11 Uploads and Photo Import

1. `POST /v1/uploads` takes `purpose` (`LETTER_IMAGE`, `IMPORT`, `KNOWLEDGE`), `contentType` and `size`, and returns a presigned S3 `POST` for `uploads/<accountId>/<purpose>/<uploadId>` with content type and length conditions, valid 10 minutes. Images are `image/jpeg` or `image/png` up to 10 MB; clients convert HEIC and downscale to 2,048 pixels on the long edge first. `KNOWLEDGE` limits are in `docs/specs/06-ai-enabled-letter-editing.md`.
2. An upload record (`ACCOUNT#<id>` / `UPLOAD#<uploadId>`) starts `PENDING` and becomes `READY` when first referenced and found with `HeadObject`. An account creates at most 100 uploads per day.
3. Images are read through presigned `GET` URLs valid 15 minutes, returned with the letter.
4. `POST /v1/letters/import` takes `uploadId` and `title`. It requires Premium. Textract `DetectDocumentText` reads the image; lines become paragraphs, split on vertical gaps larger than 1.5 line heights. The new letter keeps the photo as `importUploadId` and returns `confidence` (mean line confidence). Import counts as a new letter.
5. Legacy `imageUrl` values render through `/legacy-imports/<key>`.

### 2.12 Inbox, Unlock and Public Letters

1. `GET /v1/inbox` queries `ReceiverEmailIndex` with the caller's verified email, newest first, paginated 50 per page, excluding letters from blocked authors, reported by the caller or removed (defect `L-7`). Locked letters appear with author and title, and no body.
2. `POST /v1/inbox/unlock` takes `letterId` and `code`. A match (case-insensitive) sets `lockStatus` `UNLOCKED` with a conditional update and returns the letter. A caller gets 10 attempts per hour; the 11th returns `429 RATE_LIMITED` (defect `L-11`).
3. `GET /v1/public/letters/{id}` returns a `PUBLIC`, not removed letter, with stationery, font and image URLs, and increments `openCount`. Every other letter returns `404`.
4. `POST /v1/contact` (public) takes `name`, `email`, `message` (1 to 2,000 characters) and a honeypot field; it emails `support@writenow.social` and accepts 5 messages per hour per source IP hash.

### 2.13 Errors and Logging

1. Every error response has the shape of `docs/standards/coding-conventions.md` section 3.4 (issue #46). Codes: `VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `LETTER_LIMIT_REACHED` and `PREMIUM_REQUIRED` 402, `FORBIDDEN` 403, `NOT_FOUND` 404, `REVISION_CONFLICT` 409, `RATE_LIMITED` 429, `INTERNAL` 500.
2. Logs never contain letter text, codes, tokens or full email addresses; the logger redacts emails to the first character and domain.

## 3. Data Model

### 3.1 Legacy-Shaped Tables

Attributes in bold are new; every other attribute keeps its legacy name and type. New code tolerates every legacy value in `docs/legacy/README.md` section 2.3, including the two `notifyReceiver` items holding function text (read as `false`).

| Entity | Table | Key | Attributes | Indexes | Retention |
|---|---|---|---|---|---|
| Account | `AccountTable` / `WriteNow-Account-Test` | `id` | `username`, `email`, `membershipType`, `createdTimestamp`, `authenticationReferenceId`, `emailPreferences`, **`firstName`**, **`lastName`**, **`preferences`** (map of booleans), **`linkedAt`**, **`migratedAt`**, **`termsAcceptedVersion`** | `UsernameIndex`, `EmailIndex`, `AuthReferenceIndex` | Until account deletion |
| Letter | `DocumentTable` / `WriteNow-Document-Test` | `id` | `accountId`, `authorizationReferenceId`, `title`, `body`, `fontFamily`, `stationaryId`, `type` (`DOCUMENT`), `authorization`, `createdTimestamp`, `lastModifiedTimestamp`, `sentTimestamp`, `receiverEmail`, `shareType`, `letterCode`, `lockStatus`, `imageUrl`, `notifyReceiver`, **`content`** (map), **`contentVersion`**, **`preview`**, **`revision`**, **`stationeryKey`**, **`folderId`**, **`shareEventId`**, **`qrPath`**, **`openCount`**, **`moderationStatus`**, **`importUploadId`** | `AccountIdIndex` (legacy, removed by leg `INF-9`), `AccountLettersIndex`, `ReceiverEmailIndex` | Until deleted by its author |
| Stationery | `StationaryTable` / `WriteNow-Stationery-Test` | `id` | `stationaryKey`, `membershipTier`, `createdTimestamp`, **`name`**, **`category`**, **`tier`**, **`orientation`**, **`sortOrder`**, **`catalogVersion`** | None | Kept |
| Scheduled share | `ScheduledUpdateTableV2` / `WriteNow-ScheduledShare-Test` | `id` (letter id) | `accountId`, `authorization`, `shareType`, `receiver`, `notifyReceiver`, **`sendAt`**, **`timeZone`**, **`scheduleName`**, **`mode`**, **`visibility`** | `ScheduledDateIndex`, `AccountIdIndex` | Deleted when run or cancelled |

### 3.2 Library Table

`WriteNow-Library-<Stage>`, keys `PK` and `SK`, index `GSI1` on `GSI1PK` and `GSI1SK`, TTL attribute `ttl`.

| Entity | `PK` | `SK` | `GSI1PK` / `GSI1SK` | Attributes | Retention |
|---|---|---|---|---|---|
| Folder | `ACCOUNT#<accountId>` | `FOLDER#<folderId>` | None | `name`, `createdAt` | Until deleted |
| Block | `ACCOUNT#<accountId>` | `BLOCK#<blockedAccountId>` | None | `createdAt` | Until removed |
| Report | `REPORT#<reportId>` | `REPORT` | `REPORTS#<status>` / `<createdAt>` | `letterId`, `reporterAccountId`, `authorAccountId`, `reason`, `details`, `status`, `resolvedBy`, `resolvedAt` | Kept |
| Read receipt | `LETTER#<letterId>` | `READ#<accountId>` | None | `readAt` | Until the letter is deleted |
| Upload | `ACCOUNT#<accountId>` | `UPLOAD#<uploadId>` | None | `purpose`, `key`, `contentType`, `size`, `status` | Until its owner is deleted |
| Email claim | `EMAIL#<email>` | `CLAIM` | None | `accountId` | Until account deletion |
| Notification sent | `NOTIFY#<eventId>` | `<channel>#<target>` | None | `sentAt` | 30 days |
| Rate counter | `RATE#<scope>#<subject>` | `<window>` | None | `count` | End of window |
| Statistics | `STATS#<yyyy-mm-dd>` or `STATS#TOTAL` | `COUNTERS` | None | Counter attributes | Kept |
| Entitlement, usage | `docs/specs/05-premium-experience-with-transaction.md` section 3 | | | | |
| Device, push preference | `docs/specs/08-push-notifications.md` section 3 | | | | |
| Configuration, audit, andon flag | `docs/specs/09-admin-features.md` section 3 | | | | |
| Knowledge, recipients, AI usage | `docs/specs/06-ai-enabled-letter-editing.md` section 3 | | | | |

## 4. API

All models live in `backend/src/models/api/`. Tier `PUBLIC` needs no token; `USER` needs a valid ID token; `ADMIN` is defined in `docs/specs/09-admin-features.md` section 2.1.

| Method and path | Tier | Request | Response | Errors |
|---|---|---|---|---|
| `GET /v1/stationery` | `PUBLIC` | None | `stationeryCatalog.ts` | None |
| `GET /v1/fonts` | `PUBLIC` | None | `fontCatalog.ts` | None |
| `GET /v1/stats` | `PUBLIC` | None | `publicStats.ts` | None |
| `GET /v1/public/letters/{id}` | `PUBLIC` | None | `publicLetter.ts` | `NOT_FOUND` |
| `POST /v1/contact` | `PUBLIC` | `contactRequest.ts` | `204` | `VALIDATION_ERROR`, `RATE_LIMITED` |
| `GET /v1/me` | `USER` | None | `me.ts` | None |
| `PATCH /v1/me` | `USER` | `updateMeRequest.ts` | `me.ts` | `VALIDATION_ERROR` |
| `DELETE /v1/me` | `USER` | `deleteMeRequest.ts` | `204` | `VALIDATION_ERROR` |
| `GET /v1/letters` | `USER` | Query `folderId`, `cursor` | `letterList.ts` | `VALIDATION_ERROR` |
| `POST /v1/letters` | `USER` | `createLetterRequest.ts` | `letter.ts` | `VALIDATION_ERROR`, `LETTER_LIMIT_REACHED`, `PREMIUM_REQUIRED` |
| `GET /v1/letters/{id}` | `USER` | None | `letter.ts` | `NOT_FOUND` |
| `PATCH /v1/letters/{id}` | `USER` | `updateLetterRequest.ts` | `letterRevision.ts` | `VALIDATION_ERROR`, `NOT_FOUND`, `REVISION_CONFLICT`, `PREMIUM_REQUIRED` |
| `DELETE /v1/letters/{id}` | `USER` | None | `204` | `NOT_FOUND` |
| `POST /v1/letters/{id}/share` | `USER` | `shareLetterRequest.ts` | `shareResult.ts` | `VALIDATION_ERROR`, `NOT_FOUND`, `RATE_LIMITED` |
| `POST /v1/letters/{id}/schedule` | `USER` | `scheduleShareRequest.ts` | `scheduledShare.ts` | `VALIDATION_ERROR`, `NOT_FOUND` |
| `POST /v1/letters/import` | `USER` | `importLetterRequest.ts` | `importResult.ts` | `VALIDATION_ERROR`, `PREMIUM_REQUIRED`, `LETTER_LIMIT_REACHED` |
| `POST /v1/uploads` | `USER` | `createUploadRequest.ts` | `uploadTicket.ts` | `VALIDATION_ERROR`, `RATE_LIMITED`, `PREMIUM_REQUIRED` |
| `GET /v1/inbox` | `USER` | Query `cursor` | `inbox.ts` | None |
| `POST /v1/inbox/unlock` | `USER` | `unlockRequest.ts` | `letter.ts` | `NOT_FOUND`, `RATE_LIMITED` |
| `GET /v1/folders` | `USER` | None | `folderList.ts` | None |
| `POST /v1/folders` | `USER` | `folderRequest.ts` | `folder.ts` | `VALIDATION_ERROR` |
| `PATCH /v1/folders/{id}` | `USER` | `folderRequest.ts` | `folder.ts` | `VALIDATION_ERROR`, `NOT_FOUND` |
| `DELETE /v1/folders/{id}` | `USER` | None | `204` | `NOT_FOUND` |
| `GET /v1/scheduled-shares` | `USER` | None | `scheduledShareList.ts` | None |
| `DELETE /v1/scheduled-shares/{letterId}` | `USER` | None | `204` | `NOT_FOUND` |
| `GET /v1/blocks` | `USER` | None | `blockList.ts` | None |
| `POST /v1/blocks` | `USER` | `blockRequest.ts` | `204` | `VALIDATION_ERROR`, `NOT_FOUND` |
| `DELETE /v1/blocks/{accountId}` | `USER` | None | `204` | None |
| `POST /v1/reports` | `USER` | `reportRequest.ts` | `204` | `VALIDATION_ERROR`, `NOT_FOUND` |

Bundles: `public` (catalogs, stats, public letters, contact), `accounts` (`/v1/me`), `letters` (letters, uploads, import, inbox, folders), `schedules`, `safety` (blocks, reports). Each route appends to its bundle's `<bundle>Routes.ts`.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| `public` bundle | `ApiBundle` | App | Read stationery, Library (`STATS#`, rate counters write), letters (get, update `openCount`); `ses:SendEmail` on the domain identity |
| `accounts` bundle | `ApiBundle` | App | Read and write accounts, letters (owner query and delete), Library, scheduled shares; `scheduler:DeleteSchedule` on `WriteNow-Share-*`; `s3:DeleteObject` on `uploads/*`; `cognito-idp:AdminDeleteUser` on the stage pool |
| `letters` bundle | `ApiBundle` | App | Read and write letters, accounts (read), Library; `s3:PutObject`, `GetObject`, `DeleteObject` on `uploads/*` and `public/qr/*`; `textract:DetectDocumentText`; `sns:Publish` on the events topic |
| `schedules` bundle | `ApiBundle` | App | Read and write scheduled shares, read letters; `scheduler:CreateSchedule`, `DeleteSchedule` on `WriteNow-Share-*`; `iam:PassRole` on the scheduler role |
| `safety` bundle | `ApiBundle` | App | Read letters and accounts, write Library; `sns:Publish` |
| Events topic, notifications queue and DLQ | `Topic` (new construct), `Queue` | App | Topic to queue subscription |
| `notifications` controller | `Function` with SQS source, batch 10, partial batch failures | App | Read accounts, letters, Library; write Library `NOTIFY#`; `ses:SendEmail` |
| `scheduledShare` controller, scheduler role | `Function`, `Role` | App | Same data grants as the `letters` share path; the role may invoke only this function |
| `weeklyStats` | `ScheduledJob` `cron(0 13 ? * MON *)` | App | Read Library `STATS#`, Library entitlements; `ses:SendEmail` |
| `migrateUsers` | `Function`, invoked by `npm run cutover -- migrate-users` | App | `cognito-idp:ListUsers` on the legacy pool, `AdminCreateUser`, `AdminSetUserPassword`, `AdminResetUserPassword`, `AdminGetUser` on the stage pool; read and write accounts; `sns:Publish` |
| Stationery catalog writer | Custom resource | App | Write stationery table |

Bundles that touch a legacy table are created in Prod only when `PROD_CUTOVER_COMPLETE` is true (`docs/specs/02-infrastructure.md` section 7.1).

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| Storage | DynamoDB DAOs | In-memory DAOs | In-memory DAOs | `APP_STORAGE` |
| Blobs | S3 presigned posts and gets | `backend/.local/blobs/`, upload and read routes on the local server | In-memory map | `APP_BLOBS` |
| Email | SES v2 | Recording sink at `GET /local/recorded/email` | Recording sink | `APP_EMAIL` |
| Events | SNS to SQS | In-process dispatch to the `notifications` controller | Recording publisher | `APP_EVENTS` (`inprocess`, `sns`, `recording`) |
| Scheduler | EventBridge Scheduler | Recorded schedules; `POST /local/run/scheduled-share/<letterId>` and `POST /local/run/weekly-stats` run them | Recording scheduler | `APP_SCHEDULER` (`local`, `eventbridge`, `recording`) |
| OCR | Textract | macOS Vision text recognition through a Swift helper built by `npm run setup:ocr` | Fixed text keyed by upload | `APP_OCR` (`vision`, `textract`, `fake`) |
| Identity provider | Cognito admin APIs | In-memory user directory | In-memory user directory | `APP_IDP` (`memory`, `cognito-test`) |
| Auth | Cognito JWT authorizer | `x-dev-caller: <tier>:<id>:<email>` header | Same | `APP_AUTH` |

1. `POST /local/seed` loads fixture sets: `empty`, `demo` (three users, letters in every share state, folders, a block, a report) and `legacy` (items copied from the legacy shapes in `docs/legacy/README.md` section 2.3, including the malformed ones).
2. The local system account and welcome letter come from the `demo` and `legacy` seeds.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | Every controller, service, DAO and model at 90% or more per file. Contract suites run each DAO against its DynamoDB (with `aws-sdk-client-mock`) and in-memory implementations, and each capability against its implementations. Required cases: ownership returns `404` for other accounts on every letter route (`L-1`); duplicate `LetterShared` delivery sends once (`L-2`); `PATCH` with partial fields leaves others intact (`L-3`, `L-4`); scheduled share runs and deletes its item (`L-5`); every malformed legacy item shape loads |
| Functional | The HTTP suite in `tests/functional/api/` against the local server with the `ci` preset: sign-in provisioning and email linking, create, edit, share in each mode, inbox, unlock with the attempt limit, read receipt, block, report and admin resolution, folders, scheduled share run through `/local/run`, upload and import with the fake OCR, account deletion, the migration job against the in-memory directory |
| Integration | The same HTTP suite against Test with users created by the suite in the Test pool (`itest-` prefix, deleted afterwards) and emails to the SES mailbox simulator; Prod runs `GET /v1/health`, `GET /v1/stationery`, `GET /v1/fonts`, `GET /v1/stats` and a known public letter, read-only |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Lambda, API Gateway, SQS, SNS, EventBridge Scheduler at current traffic | Under 1 US dollar |
| SES at under 1,000 emails | 0.10 US dollars |
| Textract at under 100 imports | 0.15 US dollars (usage) |
| Total fixed | Under 2 US dollars |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `BE-1` | Shared models: `letterContent.ts`, `inkPalette.ts`, errors, `resolveCaller` with ID token claims and the dev header, logger email redaction; storage capability with Account and Letter DAOs (DynamoDB and memory) tolerating every legacy shape; `POST /local/seed` with `empty`, `demo`, `legacy` | `backend` | Unit and contract suites; functional: seed and status; integration: none (no route yet) |
| `BE-2` | `accounts` bundle: provisioning and linking, welcome letter, `GET` and `PATCH /v1/me`, devices; identity provider capability | `backend`, `cdk` | Unit; functional: provisioning, linking by email; integration: `/v1/me` with an `itest-` user in Test |
| `BE-3` | Stationery and font catalogs: data files exported read-only from Prod `StationaryTable`, the 219 font files' records, zod validation tests, the catalog custom resource, `public` bundle with catalogs | `backend`, `cdk` | Unit: every data file parses; functional: catalog routes; integration: catalogs in Test |
| `BE-4` | `letters` bundle: create, list, get, patch with revisions, delete, content derivation from legacy `body` | `backend`, `cdk` | Unit including `L-1`, `L-3`, `L-4`; functional: letter lifecycle; integration: lifecycle in Test |
| `BE-5` | Uploads capability and route, blobs local routes, letter images with presigned reads | `backend`, `cdk` | Unit; functional: upload then reference; integration: upload in Test |
| `BE-6` | Sharing in every mode, QR generation, secret codes, inbox, unlock with rate limit, public letter route, legacy URL contracts | `backend`, `cdk` | Unit; functional: each share mode, inbox, unlock limit, public route; integration: share and read between two `itest-` users |
| `BE-7` | Events and notifications: event publisher, topic, queue, controller, email templates, idempotency | `backend`, `cdk` | Unit including `L-2`; functional: recorded emails and pushes per event; integration: share to the SES simulator and a recorded notification item |
| `BE-8` | Read receipts and `LetterOpened` | `backend` | Unit; functional: open once publishes once; integration: receipt in Test |
| `BE-9` | `safety` bundle: blocks, reports, and `ReportService` resolution with account suspension (routes in `ADM-6`) | `backend`, `cdk` | Unit; functional: block hides inbox and notifications, report flow; integration: block and report in Test |
| `BE-10` | Folders | `backend` | Unit; functional: folder lifecycle and delete moves letters; integration: folders in Test |
| `BE-11` | `schedules` bundle, scheduler capability, `scheduledShare` controller | `backend`, `cdk` | Unit including `L-5`, `L-6`; functional: schedule, run through `/local/run`, cancel; integration: schedule exists in Test and is cancelled |
| `BE-12` | Photo import with the OCR capability (Textract, Vision, fake) | `backend`, `cdk` | Unit; functional: import with fake OCR; integration: import of a fixture image in Test |
| `BE-13` | Statistics counters, `GET /v1/stats`, `StatsService` for the admin console, `weeklyStats` job, contact route | `backend`, `cdk` | Unit; functional: counters after a flow, recorded weekly email; integration: stats in Test |
| `BE-14` | Account deletion and the `migrateUsers` job | `backend`, `cdk` | Unit; functional: deletion removes every owned item, migration against the in-memory directory is idempotent; integration: delete an `itest-` user in Test |
| `BE-15` | `npm run export:fixtures` for every response model | `backend` | Unit: every fixture parses with its schema |

## Appendix: Implementation Progress

### `BE-1`, 2026-12-04

1. `letterContent.ts` and `inkPalette.ts` landed with leg `WEB-2` (`docs/specs/04-web-app.md`); errors and the logger's email redaction landed with `BI-1`.
2. `models/account.ts` and `models/letter.ts` read every shape in the live tables, checked read-only against Prod: one account with `createdTimestamp` as a string, one without `emailPreferences`, mixed-case emails, `notifyReceiver` as strings including function text (read as `false`), `authorization` outside `PUBLIC` and `PRIVATE` (read as `PRIVATE`), and a malformed `content` map (read as absent).
3. `AccountDao` and `LetterDao` have DynamoDB and in-memory implementations. Updates name only the attributes they change and remove attributes set to `undefined`; letter updates check `revision`, treating a legacy item without one as revision 0. Account creation writes the email claim in the same transaction. Every expression comes from `dao/shared/dynamo.ts`, and the contract suites run both implementations, the DynamoDB one through `tests/support/fakeDynamo.ts`, which accepts only that expression grammar.
4. `resolveCaller` reads `sub`, `email`, `email_verified` and `cognito:groups` from the JWT authorizer claims, and `x-dev-caller` only where the composition root allows it, which only the local server does.
5. `POST /local/seed` loads `empty`, `demo` (the system account, author, recipient, Premium and admin users, and a letter in each share state) or `legacy` into in-memory storage, and refuses `dynamodb-test`, so a seed never writes to AWS. Folders, blocks and reports join the `demo` set with the legs that add their DAOs.
6. Gates: build clean; lint 0 warnings; 116 unit tests, every file at 90% or more; 8 functional tests including seed and status.

### `BE-2`, 2026-12-04

1. The `accounts` bundle serves `GET` and `PATCH /v1/me` through `AccountService`: find by `sub`, else link by verified email conditional on the old reference, else create with the email claim in one transaction; a lost race re-reads the winner and links it. Resolved accounts are cached per instance for 5 minutes. A new account receives the welcome letter from the system account: in Prod the legacy WriteNow account `2f65c45b-b221-4ccc-93a0-5cfa8f243f57`, in Test and locally a fixed id.
2. `me.ts` carries `tier` from `membershipType` and `isAdmin` from the token's groups; leg `PRM-1` adds the entitlement summary. `currentTermsVersion` is `2026-12-01` until runtime configuration (leg `ADM-3`) takes it over. Email preferences read the new `preferences` map and fall back to the legacy `emailPreferences` string, which every update writes alongside from `emailOnReceived`.
3. The identity provider capability moves to leg `BE-14`, the first leg that calls it (account deletion and migration). Devices belong to `docs/specs/08-push-notifications.md`, as section 1 rule 5 states.
4. `cdk/`: `HttpApi` adds a Cognito JWT authorizer accepting the `web`, `ios` and, in Test, `itest` clients; `ApiBundle` puts every route above `PUBLIC` behind it. `Table.grantData` grants item actions on the table and each named index with no wildcard. The accounts bundle exists in Test now and in Prod after the cutover.
5. Integration: the Test pool's `itest` client allows the admin password flow, and the verification step creates an `itest-` user at the SES mailbox simulator, signs in, runs the shared `/v1/me` suite and deletes the user. The account records it creates in `WriteNow-Account-Test` stay until leg `BE-14` deletes accounts.
6. Gates: `backend` build clean, lint 0 warnings, 132 unit tests with every file at 90% or more, 12 functional tests; `cdk` build clean, lint 0 warnings, 95 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings.

### `BE-3`, 2026-12-04

1. `backend/data/stationery/` holds the 105 designs exported read-only from Prod `StationaryTable`, each keeping its legacy `id` and key. Names come from the file names (`Letter A` for the alphabet set), categories from the key's folder, and the six loose images form the category `classics`; every design is `FREE` and `PORTRAIT`. `backend/data/fonts/` holds the 219 families from leg `WEB-2`.
2. A bundled Lambda cannot list a directory, so `npm run catalog:index` writes `src/service/catalog/catalogFiles.ts`, importing every data file; a unit test fails when it is stale. Data files are parsed with zod when the catalog loads, and a unit test checks every design's image and every font's file exist.
3. The `public` bundle serves `GET /v1/stationery` (grouped by category in a fixed order, then by `sortOrder`, with `imagePath`) and `GET /v1/fonts` (by family), each cacheable for an hour. It touches no table, so it deploys to Test and Prod now.
4. The `CatalogWriter` construct runs `controller/custom-resource/stationeryCatalogHandler.ts` as a custom resource whose version is a hash of the data files, so each change rewrites the table. It upserts the catalog attributes and the legacy `stationaryKey` and `membershipTier`, never deletes, and leaves other legacy attributes alone. It runs in Test now and in Prod once the cutover imports `StationaryTable`.
5. Gates: `backend` build clean, lint 0 warnings, 146 unit tests with every file at 90% or more, 14 functional tests; `cdk` build clean, lint 0 warnings, 99 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings.

### `BE-4`, 2026-12-05

1. The `letters` bundle serves `POST`, `GET`, `PATCH` and `DELETE` on `/v1/letters` and `/v1/letters/{id}` behind the user pool authorizer. Anyone but the author, or the verified recipient of a sent letter that moderation has not removed, gets 404 (`L-1`). `PATCH` writes only the fields sent and requires `expectedRevision`; a stale revision answers 409 `REVISION_CONFLICT` with the current revision (`L-3`, `L-4`). `folderId: null` files a letter as unfiled.
2. A legacy letter is served from its `body`, split into paragraphs, with font `La Belle Aurore` and the stationery key taken from its `stationaryId` URL. Its first content save writes `content`, `contentVersion` and `preview` and removes `body`.
3. Creating a letter spends a credit through `LetterCredits`. Until leg `PRM-1` supplies entitlements, both composition roots pass `UNLIMITED_CREDITS`.
4. `AccountLettersIndex` projects the list fields plus `authorization`, `letterCode`, `openCount` and `qrPath`, which the library's share state needs. DynamoDB cannot change a projection in place, so leg `INF-2` dropped the first definition from Test and this leg creates the index again; Prod creates it at the cutover from this definition. The in-memory letter DAO projects the same fields, so functional tests see what DynamoDB returns.
5. The bundle deploys where the legacy tables exist, alongside the accounts bundle: Test now, Prod after the cutover. It reads and writes the account, letter and library tables through `Table.grantData`.
6. Gates: `backend` build clean, lint 0 warnings, 162 unit tests with every file at 90% or more, 17 functional tests; `cdk` build clean, lint 0 warnings, 99 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings. The integration lifecycle runs in Test through the pipeline.
7. The coverage figures above came from runs without coverage; the pipeline's coverage gate then failed on the bundle's controller and handler, and their unit tests followed in a bugfix commit.

### `BE-5`, 2026-12-05

1. The blobs capability (`service/blobs/blobStore.ts`) presigns uploads and reads, heads and deletes objects. `s3BlobStore` uses S3 presigned posts with `content-length-range` and `Content-Type` conditions, and presigned gets. `localBlobStore` keeps the same semantics on the local server: a grant names one key, type and largest size, is used once and expires, and read URLs expire. It stores bytes on disk under `backend/.local/blobs/` (`APP_BLOBS=disk`, presets `local`, `local-aws` and `local-aws-auth`) or in memory (`APP_BLOBS=memory`, preset `ci`). There is no S3 option locally, because the attachments bucket's name carries the account id, which the repository does not hold.
2. The local server takes uploads at `POST /local/blobs` (form data parsed by `local/multipart.ts`) and serves reads at `GET /local/blobs/<key>?expires=`. Functional test files now run one at a time, because they share one server and a seed replaces its storage.
3. `POST /v1/uploads` joins the `letters` bundle. It records the upload `PENDING` in the Library table and grants a post to `uploads/<accountId>/<purpose>/<uploadId>` for 10 minutes, capped at the declared size. Images are JPEG or PNG up to 10 MB; an account makes at most 100 uploads per UTC day, counted in an `UPLOADDAY#<date>` item with optimistic retries. `IMPORT` needs Premium and answers 402 `PREMIUM_REQUIRED` (new `PaymentRequiredError`). `KNOWLEDGE` answers `VALIDATION_ERROR` until spec 06 adds its limits.
4. A letter's image blocks name uploads by `attachmentId`. Creating or saving a letter checks each one belongs to the author and exists (`HeadObject`), then marks it `READY` with the first letter that referenced it. `GET /v1/letters/{id}` returns 15-minute presigned reads in `imageUrls`, for the author and the recipient alike. Deleting a letter deletes the uploads it first referenced.
5. The letters bundle gets `UPLOADS_BUCKET` and, through `Bucket.grantPrefix`, `s3:PutObject`, `GetObject` and `DeleteObject` on `uploads/*` plus `ListBucket` limited to that prefix, so a missing object reads as 404. The attachments bucket allows `POST` and `GET` from the stage's site origin; a stage without a domain has no origin yet.
6. Gates: `backend` build clean, lint 0 warnings, 185 unit tests with every file at 90% or more, 19 functional tests; `cdk` build clean, lint 0 warnings, 100 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings. The integration upload runs in Test through the pipeline.

### `BE-6`, 2026-12-05

1. `POST /v1/letters/{id}/share` shares by link, secret code or QR code, publicly or privately, setting the recipient (lowercase), `authorization`, the legacy `shareType` (`URL`, `SECRET_KEY`, `QR_CODE`), `sentTimestamp`, `shareEventId`, `notifyReceiver` and the code or QR path in one update conditional on the author, without a new revision, so an open editor keeps saving. A private or sealed share needs a recipient. Sharing again replaces the recipient and returns the earlier one as `previousRecipient`. An account shares 50 times a day.
2. Links keep the legacy paths, `<site>/view/<id>` when public and `<site>/letters/<id>` when private; the site comes from `SITE_URL`. Secret codes are 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` from a cryptographic generator, matched without regard to case, so legacy five character codes still open. QR codes are PNGs of the link stored at `public/qr/<letterId>-<shareEventId>.png` in the attachments bucket and returned as their `/media/qr/` URL; the local server serves the same path.
3. `GET /v1/inbox` lists letters sent to the caller's verified email from `ReceiverEmailIndex`, newest first, 50 a page, with the author's name, leaving out removed letters; a sealed letter carries its title and no preview. Leaving out blocked authors and reported letters joins with the safety bundle (leg `BE-9`).
4. `POST /v1/inbox/unlock` opens a sealed letter for its recipient with its code and returns it; any other caller, letter or code gets 404, and the 11th try in an hour gets 429 (`L-11`). A sealed letter read through `GET /v1/letters/{id}` by its recipient now shows only its title until it is unlocked, which closes a way around the code.
5. `GET /v1/public/letters/{id}` returns a `PUBLIC` letter not removed by moderation, with its author's name and photo URLs, and counts the open. The public bundle gets the letter tables where they exist (Test now, Prod after the cutover); until then the route answers 404.
6. The rate counters of section 3.2 (`RATE#<scope>#<subject>` / `<window>`, with `ttl` at the window's end) back the share, unlock and upload limits; the upload limit of leg `BE-5` moved onto them. `createLetterServices` builds the letter services for both composition roots. The DynamoDB fake now treats indexes as sparse, as DynamoDB does. Publishing `LetterShared` joins with the events capability in leg `BE-7`.
7. Gates: `backend` build clean, lint 0 warnings, 212 unit tests with every file at 90% or more, 22 functional tests; `cdk` build clean, lint 0 warnings, 100 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings. Integration in Test: two `itest-` users share a sealed letter, find it in the inbox and open it; a public link reads anonymously, a QR image loads from the site, and the unlock limit holds.

### `BE-7`, 2026-12-05

1. Domain events (`models/events.ts`: `LetterShared`, `LetterOpened`, `ReportFiled`, `AccountMigrated`) go through the events capability: SNS topic `WriteNow-Events-<Stage>` in the stages, in-process dispatch to the notifications service locally (`APP_EVENTS=inprocess` in every preset), and a recording publisher in tests. Sharing publishes `LetterShared` with the link, code or QR URL, and the share result now returns its `eventId`. The other events arrive with legs `BE-8`, `BE-9` and `BE-14`.
2. The topic feeds queue `WriteNow-Notifications-<Stage>` with raw message delivery; the `notifications` controller reads ten messages at a time, parses each with zod and reports only the failed ones, so a message moves to `WriteNow-NotificationsDLQ-<Stage>` after three receives, where any message raises an alarm. The new `Topic` (encrypted with the AWS managed SNS key, TLS only), `Queue` (SQS managed encryption, TLS only, the dead-letter queue and its alarm) and `Notifications` constructs build them; they exist where the legacy tables exist.
3. Emails: the author's share confirmation (with the link, the code, or the QR image), the recipient's notice when `notifyReceiver` is set (never the code), the author's open notice, support's report notice and the migrated user's welcome. Each follows the person's email preferences; an unknown recipient gets the notice. Templates render HTML and text with the brand, the letter title, the action link and the preferences link, and SES v2 sends them from `noreply@writenow.social` with replies to `support@writenow.social`. Locally a recording sink holds them at `GET /local/recorded/email`, which waits for in-process events to finish.
4. Each send first claims `NOTIFY#<eventId>` / `email#<target>` in the Library table with a condition that it does not exist and a 30 day `ttl`, so a retried message never sends twice (`L-2`). A send that fails gives its claim back before the message is retried, so a failed send is not lost.
5. Not here yet: blocked authors' letters will send their recipients nothing once blocks exist (leg `BE-9`); push notifications use the same queue in `docs/specs/08-push-notifications.md`.
6. Test verification may read Library items (`dynamodb:GetItem` on `WriteNow-Library-Test`) to find a share's sent marker.
7. Gates: `backend` build clean, lint 0 warnings, 229 unit tests with every file at 90% or more, 23 functional tests; `cdk` build clean, lint 0 warnings, 102 unit tests with every file at 90% or more, functional synth with zero cdk-nag findings. Integration in Test: a share to the SES success simulator leaves its sent marker within a minute.

### `BE-8`, 2026-12-05

1. When the recipient first reads a letter's body through `GET /v1/letters/{id}` (or opens it with its code, which returns the body), the service writes `LETTER#<id>` / `READ#<accountId>` with `readAt`, conditional on its absence, and publishes `LetterOpened` once, naming the reader by first and last name, else username. Reading a sealed letter's title records nothing.
2. `GET /v1/letters/{id}` returns `readAt` (the first read) to the author of a sent letter and to the recipient, and `openCount` (anonymous public reads) to the author. Deleting a letter deletes its receipts.
3. `LetterOpened` emails the author when `emailOnOpened` is on, through the queue of leg `BE-7`; a second read sends nothing.
4. Gates: `backend` build clean, lint 0 warnings, 234 unit tests with every file at 90% or more, 23 functional tests; `cdk` unchanged. Integration in Test: after the recipient opens a shared letter, its author sees `readAt`.

### `BE-9`, 2026-12-05

1. The `safety` bundle serves `GET`, `POST /v1/blocks`, `DELETE /v1/blocks/{accountId}` and `POST /v1/reports`. A reader blocks an author by account or by a letter they received or can read publicly; the list names each author as letters do. Blocks live at `ACCOUNT#<id>` / `BLOCK#<blockedId>`. A blocked author sees no difference: their shares succeed, but the inbox leaves their letters out and the recipient gets no notice.
2. A report on a received or public letter writes `REPORT#<id>` / `REPORT` (indexed on `GSI1` by `REPORTS#<status>`) and, in the same transaction, `ACCOUNT#<reporter>` / `REPORTED#<letterId>`, which takes the letter out of the reporter's inbox at once; `ReportFiled` emails support through the queue.
3. `ReportService` lists open reports and resolves each once as `DISMISSED`, `LETTER_REMOVED` (the letter's `moderationStatus` becomes `REMOVED`, hiding it from its recipient and the public route) or `ACCOUNT_SUSPENDED` (also sets the author's `suspendedAt` and `suspendedBy` and disables their user through the identity provider). Its routes arrive with leg `ADM-6`; the identity provider has an in-memory implementation here, and leg `BE-14` adds Cognito.
4. The bundle deploys where the legacy tables exist and publishes to the events topic. The DynamoDB fake now reads `begins_with` sort key conditions, as the block and report queries use.
5. Gates: `backend` build clean, lint 0 warnings, every file at 90% or more, 26 functional tests; `cdk` build clean, lint 0 warnings, every file at 90% or more, functional synth with zero cdk-nag findings. Integration in Test: a reader blocks and unblocks an author and reports a letter, between two `itest-` users.

### `BE-10`, 2026-12-05

1. `GET`, `POST /v1/folders`, `PATCH` and `DELETE /v1/folders/{id}` join the `letters` bundle and serve the models leg `WEB-5` wrote first. Folders live at `ACCOUNT#<id>` / `FOLDER#<folderId>` with `name` (1 to 60 characters, trimmed) and `createdAt`, one level deep, at most 100 per account, listed by name.
2. Deleting a folder files each of its letters as unfiled, page by page, without a new revision, then deletes the folder. Creating or moving a letter into a folder that is not the author's answers `VALIDATION_ERROR`.
3. Gates: `backend` build clean, lint 0 warnings, every file at 90% or more, every functional test passing; `cdk` build clean, lint 0 warnings, every file at 90% or more, functional synth with zero cdk-nag findings. Integration in Test: an `itest-` user creates, renames, fills and deletes a folder.

### `BE-11`, 2026-12-05

1. The `schedules` bundle serves `POST /v1/letters/{id}/schedule`, `GET /v1/scheduled-shares` and `DELETE /v1/scheduled-shares/{letterId}`. A schedule takes the share request plus `sendAt` (a local date and time) and an IANA `timeZone`, 15 minutes to a year ahead; it writes the `ScheduledUpdateTableV2` item keyed by the letter id (with `mode`, `visibility`, `receiver`, `notifyReceiver`, `sendAt`, `timeZone`, `scheduleName` and the legacy `shareType` and `authorization`) and creates the one-time EventBridge Scheduler schedule `WriteNow-Share-<letterId>` in that time zone, which deletes itself after it runs (`L-6`). Scheduling a letter again replaces both. The list shows the caller's shares soonest first, leaving out legacy items without a send time.
2. The `scheduledShare` controller re-reads the item, shares the letter as its author through the share service (so the share publishes `LetterShared` and its emails follow), and deletes the item. A cancelled share has no item and does nothing; a letter deleted meanwhile, or a legacy item, deletes the item (`L-5`). A share that keeps failing lands, after three retries within an hour, in `WriteNow-ScheduledSharesDLQ-<Stage>`, which alarms. Deleting a letter also deletes its scheduled share and schedule.
3. The `ScheduledShares` construct builds the controller, the role EventBridge Scheduler assumes to invoke only it and to send to the dead-letter queue, and the queue with its alarm; the schedules bundle may create and delete `WriteNow-Share-*` schedules and pass that role, and the letters bundle may delete them. Every bundle that reads letters now gets the four table names and their grants in one place.
4. The scheduler capability is EventBridge Scheduler in the stages and a recorded schedule locally (`APP_SCHEDULER=local` or `recording`); `POST /local/run/scheduled-share/<letterId>` runs one at once. Running EventBridge from a developer machine is not offered, since a schedule's target is the stage's function.
5. Gates: `backend` build clean, lint 0 warnings, every file at 90% or more, 29 functional tests including a scheduled share run through `/local/run` reaching its recipient's inbox; `cdk` build clean, lint 0 warnings, every file at 90% or more, functional synth with zero cdk-nag findings. Integration in Test: a schedule is created and cancelled before it runs.

### `BE-13`, 2026-12-05

1. Services count letters created, shares, first opens and accounts created at `STATS#<yyyy-mm-dd>` and `STATS#TOTAL` / `COUNTERS` in the Library table with atomic `ADD`, by UTC day. A counter that fails is logged and never fails the request. Seeding the total from the legacy table counts belongs to the cutover, leg `INF-7`.
2. The `public` bundle serves `GET /v1/stats` (`lettersWritten`, `lettersShared`, cached 1 hour) and `POST /v1/contact`, which emails support and takes five messages an hour per hashed source address; a filled `website` honeypot is accepted and dropped. Every stage gives the bundle the Library table and `ses:SendEmail`.
3. `StatsService` returns the last N days' counters for the admin console of leg `ADM-7`. The `weeklyStats` `ScheduledJob` emails the last 7 days' sums to the alert address every Monday at 13:00 UTC; the Premium count joins it with leg `PRM-1`. Locally `POST /local/run/weekly-stats` sends it to the recording sink as `alerts@writenow.test`.
4. Gates: `backend` build clean, lint 0 warnings, every file at 90% or more, 31 functional tests including counters after a write-and-share flow and the recorded weekly email; `cdk` build clean, lint 0 warnings, every file at 90% or more, functional synth with zero cdk-nag findings. Integration in every stage: `GET /v1/stats` answers totals, and `POST /v1/contact` drops a honeypot message and rejects an invalid one.

### `BE-14`, 2026-12-05

1. `DELETE /v1/me` joins the `accounts` bundle and takes `{ "confirm": "DELETE" }`. It deletes the account's letters page by page through the letter service (each with its images, read receipts, scheduled share and schedule), its remaining uploads and their objects, its folders, blocks and reported marks, its Cognito user, and last the account with its email claim, so a deletion that stops partway runs again. Reports it filed stay for moderation, and letters others sent it stay with their authors. The claim goes only while it still names the account.
2. The identity provider capability gains `deleteUser`, `hasUser`, `createMigratedUser` and `legacyUsers`, with a Cognito implementation over the stage pool and the in-memory directory locally (`APP_IDP=memory` in every preset). `APP_IDP=cognito-test` arrives with the `cognito-test` sign-in it pairs with.
3. The `migrateUsers` job takes `{ "legacyUserPoolId" }` from the cutover script, so no pool id lives in the stack. For each verified legacy user with an account it writes the email claim, and when the stage pool lacks the user it creates one (no invitation, a random permanent password, then a required reset), links the account (`authenticationReferenceId`, `linkedAt`, `migratedAt`) and publishes `AccountMigrated`, whose email is "WriteNow has a new home". It returns and logs account ids only, and a second run links nobody. Its role may list users in any pool, since the legacy pool's id arrives only at the cutover. Locally `POST /local/run/migrate-users` seeds the legacy users and runs it.
4. The DynamoDB fake now checks conditions on deletes.
5. Gates: `backend` build clean, lint 0 warnings, every file at 90% or more, 34 functional tests including deletion of every owned item and an idempotent migration; `cdk` build clean, lint 0 warnings, every file at 90% or more, functional synth with zero cdk-nag findings. Integration in Test: an `itest-` user writes and publicly shares a letter, deletes its account, and the letter is gone.

### `BE-15`, 2026-12-05

1. `npm run export:fixtures` writes one JSON file per response body to `mobile-app/WriteNowKit/Tests/WriteNowModelsTests/Fixtures/`: 19 hand-written fixtures in `tests/support/apiFixtures.ts` covering every block type and run mark, absent optional fields, legacy share types (`SECRET_KEY`, `IMPORT`), a sealed and an open inbox letter, the author's and the recipient's view of a letter, and both catalogs.
2. `tests/unit/fixtures.test.ts` parses every fixture with its schema and fails when a model in `src/models/api/` is neither a response with a fixture nor listed as a request body or shared piece, so a new response model needs its fixture.
3. The backend README lists `controller/direct/`, the home of the `migrateUsers` controller of leg `BE-14`, and `tsconfig.json` includes `scripts/`.
4. Gates: `backend` build clean, lint 0 warnings, every file at 90% or more, every functional test passing; `WriteNowKit` `swift test` passing with the exported files.

### `BE-12`, 2026-12-05

1. `POST /v1/letters/import` joins the `letters` bundle. It takes `uploadId` (an upload with purpose `IMPORT`) and `title`, requires Premium (`PREMIUM_REQUIRED` otherwise), reads the photo's bytes, and runs OCR. Lines sorted top to bottom become paragraphs, split on vertical gaps larger than 1.5 mean line heights; lines within a paragraph keep their breaks. The letter is created through the letter service in the default font, so it counts as a new letter, keeps the photo as `importUploadId`, and owns it: deleting the letter deletes the photo. The response is `importResult.ts`: the letter and `confidence`, the mean line confidence from 0 to 100. A photo without writing answers `VALIDATION_ERROR`.
2. The OCR capability takes the image as bytes: Textract `DetectDocumentText` in the stages, macOS Vision locally through `.local/bin/ocr-vision`, which `npm run setup:ocr` builds from `scripts/ocr-vision.swift`, and fixed text in tests. `APP_OCR` is `vision` in the `local` preset, `textract` in `local-aws` and `local-aws-auth`, and `fake` in `ci`. The blobs capability gains `bytes`.
3. The letters bundle may call `textract:DetectDocumentText`, which names no resource. The Test verification step may update the Test Account table, so the import test makes its own `itest-` user Premium.
4. Gates: `backend` build clean, lint 0 warnings, every file at 90% or more, every functional test passing, including an import with the fake OCR and the Premium check; `cdk` build clean, lint 0 warnings, every file at 90% or more, functional synth with zero cdk-nag findings. Integration in Test: an `itest-` user made Premium imports `tests/support/fixtures/letter-photo.png` through Textract and gets "Dear Grandma," and its next paragraph back.
