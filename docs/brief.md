# WriteNow

Status: Draft, 2026-12-01.

People who want to send a personal, handwritten-feeling letter have two choices: paper, which is slow and gets lost in a closet, or email and chat, which feel disposable. WriteNow is an online letter service at `writenow.social`: a person writes a letter on designed stationery in a handwriting font, shares it by link, secret code or QR code, now or on a chosen date, and the recipient reads it on the web or in the iOS app. WriteNow keeps every letter safe. This brief covers the full rewrite of the 2022 system described in `docs/legacy/README.md`, onto the blueprint, keeping its data, domain and users.

## 1. Value

Writing and receiving a WriteNow letter feels like a real letter: the stationery, the handwriting fonts and the reveal of a locked letter are the product. A user notices it when the letter they open looks exactly as the author composed it, on any device, and when sharing it takes under a minute.

## 2. Users

| User | Needs | Identity |
|---|---|---|
| Visitor | Learn what WriteNow is, see real examples, read a public letter shared with them | Guest |
| Recipient | Read letters sent to their email address, unlock locked letters, block a sender, report abuse | Signed in (free) |
| Writer | Write, style, organize and share letters; schedule shares; import a paper letter | Signed in (free or Premium) |
| Premium writer | Premium stationery, unlimited letters, photo import, AI drafting with a personal knowledge base | Signed in, Premium |
| Operator | Grant and revoke Premium, review reports, see usage statistics | Admin |

## 3. Product

### 3.1 Web

1. Marketing site: home page with live examples of letters on stationery, how it works, pricing (Free and Premium), statistics, FAQ (cost, personal information, importing), privacy policy, terms, contact form.
2. Sign up, sign in, password reset, email verification.
3. Library: my letters (drafts and sent) in folders, inbox of received letters, scheduled shares.
4. Editor: rich text letter editor on stationery with fonts, formatting, lists, colors, images, autosave and a distraction-free mode; AI drafting for Premium.
5. Share flow: link, secret code or QR code, optional email to the recipient, now or on a date.
6. Letter view: public view at `/view/<id>`, private view at `/letters/<id>`, unlock flow for locked letters, read receipts.
7. Stationery gallery by category, with Premium sets marked.
8. Account: profile, email preferences, blocked senders, Premium status, account deletion.
9. Admin: Premium grants, report review, statistics.

### 3.2 Mobile

A native iOS app with full parity with the web app's signed-in features (`docs/specs/07-ios-app.md`), plus camera import. Push notifications on iOS and the web are specified in `docs/specs/08-push-notifications.md`. It meets the App Store requirements recorded in `docs/specs/07-ios-app.md` section 2.10.

### 3.3 Admin

An admin console in the web app for the Admin role (`docs/specs/09-admin-features.md`): pipeline runs with an on-demand run, runtime configuration of limits and feature switches, the andon cord, reports, users, Premium grants, statistics and an audit log. A weekly statistics email goes to the alert address.

### 3.4 AI

Premium writers draft and edit letters with Amazon Nova models on Amazon Bedrock. The model fills a schema the server defines (a letter document, or a replacement for a selected passage) from the user's instruction, the current draft and the user's knowledge base: notes, uploaded documents, photo descriptions and recipient profiles. The server validates the answer and the user accepts or discards it; nothing is saved or sent without the user (`docs/specs/06-ai-enabled-letter-editing.md`).

## 4. Key Metrics

1. Letters shared per week, counted from share events; target: grows month over month after launch.
2. Share completion: shares completed divided by share flows started; target 80% or more.
3. Recipient open rate: shared letters opened within 7 days divided by letters shared; target 60% or more.
4. Premium accounts, counted from entitlements.
5. Error rate: 5xx responses divided by requests, per stage; target under 0.5%.

## 5. Out of Scope

1. User-uploaded stationery (issue #93).
2. Android.
3. Payments outside Apple in-app purchase; web checkout of any kind.
4. Printing and mailing physical letters.
5. Collaborative editing of one letter by several authors.

## 6. Constraints

1. Fixed monthly infrastructure cost stays under 25 US dollars, excluding usage-driven Bedrock, Textract and SES charges.
2. No existing DynamoDB table, S3 bucket or item in them is deleted, and no stateful resource is replaced, at any point of the rewrite.
3. The domain `writenow.social` and its email records stay in service; every URL ever sent in an email or QR code (`/view/<id>`, `/letters/<id>`) keeps working.
4. Accessibility meets WCAG 2.2 AA on web and iOS.
5. The repository is safe to make public: no account ids, secrets, user data or private endpoints in it.

## Appendix: Clarifications

Binding decisions, one numbered statement each, grouped by topic. Specs follow these without re-deciding them.

### Project and Repository

1. The rewrite is built on `master`, the branch the pipeline builds. Branch `rewrite` merged into `master` on 2026-12-01 with the baseline and specs; the legacy code is commit `b6ee8d1` and earlier, and the rewrite commits can be reverted to get it back.
2. Every line of legacy code is rewritten; nothing from `infra/`, `backend-service/` or the legacy `web-app/` is copied. Legacy assets live in `docs/legacy/` until a leg moves them into a package.
3. The blueprint's reusable review subagents are not part of this repository; its playbooks, standards, scripts and skills are.
4. AWS profile `writenow`, region `us-east-1`, account of the legacy system. Test and Prod both run in that account.
5. Alerts, budget notices and the weekly statistics email go to `seththeeke@gmail.com`.
6. The repository becomes public later, so it holds no secrets, account ids or user data.
7. Execution of the specs starts only on the owner's go-ahead.
8. The pipeline never starts on a push. It runs once a day on a schedule and on demand from the admin console or the AWS CLI, to keep CodePipeline and CodeBuild cost low.
9. The legacy production system is not patched; its defects are fixed by the rewrite.

### Data and Infrastructure

1. `AccountTable`, `DocumentTable`, `StationaryTable` and `ScheduledUpdateTableV2` keep their names, keys and items in Prod. The Prod stateful stack takes ownership of them by CloudFormation resource import; the Test stage has its own tables with the same key schemas.
2. Buckets `stationary-bucket`, `write-now-qr-code-bucket` and `write-now-import-letter-bucket` keep their names and objects in Prod and are imported into the Prod stateful stack. Buckets `writenow.social`, `write-now-email-images-bucket` and `write-now-support-email-bucket` are retained untouched outside every stack.
3. The SES domain identity, the support mail receipt rule set, the hosted zone and its `MX`, `TXT` and DKIM records stay as they are. The legacy SES templates stay in place unused.
4. New data that has no legacy table lives in one new single-table design table, `WriteNow-Library-<Stage>`.
5. The legacy `WriteNowInfraStack` and `WriteNowWebInfra` stacks are deleted at cutover, retaining every stateful resource, by the scripted cutover in `docs/specs/02-infrastructure.md` section 7.

### Identity

1. Each stage has a new CDK-managed Cognito User Pool with email as the sign-in name. The legacy pool `WriteNowPrototypeUserPool` is left in place, unused after cutover.
2. A scripted migration job creates every legacy user in the new Prod pool by verified email, links the user to their existing `AccountTable` record and letters, and emails a password reset. Users set a new password; nothing in the migration is manual.
3. Sign up collects email and password, and optionally first and last name. Phone numbers are not collected.

### Letters and Sharing

1. Letters use a structured rich text document format rendered identically by the web and iOS apps. Legacy plain-text letters render as before and convert to the new format on their first edit.
2. The editor supports bold, italic, underline, strikethrough, four text sizes, alignment, bulleted and numbered lists, a closing block, ink colors from a curated palette, per-span fonts, inline photos, autosave with a server-confirmed saved time, undo and redo, word count and a distraction-free mode.
3. Every legacy share mode stays: public or private link, secret code, QR code, scheduled share, and the optional email to the recipient.
4. Photo import (OCR of a paper letter) stays and is a Premium feature.
5. Folders and read receipts are built.
6. Recipients can block a sender and report a letter; blocked senders cannot share with them, and reports go to the admin review queue.

### Premium

1. Accounts are Free or Premium. Premium is granted by an admin; purchasing is specified in `docs/specs/05-premium-experience-with-transaction.md` and built only after the owner approves its legs.
2. Premium unlocks Premium stationery, photo import, AI drafting and editing, and unlimited letters.
3. A Free account creates at most 3 new letters per calendar month (UTC), counting new drafts and imports. Editing, sharing and receiving letters are never limited.
4. AI drafting has its own spec, `docs/specs/06-ai-enabled-letter-editing.md`. Its knowledge base holds text notes, uploaded documents, photo descriptions and recipient profiles.

### Clients

1. The iOS app has full parity with the web app's signed-in features at version 1.0, plus camera import.
2. The iOS app uses the Apple Developer team of the Rook app and bundle id `social.writenow.app`.
3. The marketing site is new; the brand keeps the WriteNow name and the warm look of the legacy site: the "Write Now" script wordmark in Moon Dance, a coral accent and blush and cream surfaces, refined for contrast (`docs/specs/10-web-experience.md` section 2.1). The blue `#0E67B4` of the old logo file retires (owner, 2026-12-05).
4. WriteNow is free to start; the marketing site states what Free includes and what Premium adds.
5. There is no Etsy shop link; the shop is being retired.

### Push Notifications

1. Push notifications have their own spec, `docs/specs/08-push-notifications.md`, covering iOS (APNs) and browsers (Web Push). Its product model (section 2) is reviewed by the owner before its delivery legs run.

### AI

1. Deployed stages use only Amazon models on Bedrock: Amazon Nova 2 Lite, with Amazon Nova Premier evaluated as a challenger.
2. Local development keeps the developer's Claude Code for AI answers, local only.

### Admin

1. One Admin role: the Cognito group `admin` per stage, with full access to the admin console. Every admin action is written to an audit log.
2. Admins change limits and feature switches at runtime, without a deploy. Terms versions and site notices are not runtime settings.
3. An andon cord, on the All Play model, pauses AI and photo import automatically when Bedrock or Textract spend passes its monthly budget, and admins pull or release it from the console.

### Data Model

1. A letter has one recipient. Sharing it again replaces the recipient after the author confirms a warning that the earlier recipient loses access.
