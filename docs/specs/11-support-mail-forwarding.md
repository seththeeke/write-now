# Support Mail Forwarding

Status: Approved, 2026-12-12.

Mail sent to `support@writenow.social` reaches the owner today as the raw JSON of an SNS email subscription, with the message itself Base64-encoded MIME inside it, which cannot be read in a mail client. This spec replaces those subscriptions with a forwarder that parses each message and sends the owner one readable email: the original subject, a short header block, the original body and the original attachments, with replies going straight to the sender.

Related: `docs/brief.md` Clarifications "Project and Repository" 5 and 6, "Data and Infrastructure" 2 and 3; `docs/specs/02-infrastructure.md` section 2.1 rule 4; `docs/specs/03-backend.md` sections 2.6 and 6; `docs/legacy/README.md` section 2.2.

## 1. Scope

1. A `supportMail` controller and service in `backend/` that turn one SES inbound notification into one readable forward.
2. The Email capability gains a sender display name, a reply-to address and attachments.
3. A Prod-only Lambda in `WriteNowApp-Prod` subscribed to the hand-built topic `SupportEmailForwardingTopic`.
4. Removal of the topic's two email subscriptions once the forward is verified in Prod.
5. Not in this spec: a support inbox in the admin console, replying from `support@writenow.social`, spam or virus filtering, and any change to the receipt rule set `ForwardEmailWriteNowDomain` or the bucket `write-now-support-email-bucket`.

## 2. Behavior

### 2.1 Inbound Path

1. The receipt rule set `ForwardEmailWriteNowDomain` stays as it is: rule `ForwardEmailsWriteNow` matches `support@writenow.social`, publishes the message to `SupportEmailForwardingTopic` with Base64 encoding, and stores it in `write-now-support-email-bucket` under its SES message id.
2. The topic delivers each notification to the `supportMail` Lambda. No email subscription remains on the topic after leg `SUP-3`.
3. The controller parses the SNS record and the SES notification inside it with zod. The raw message is the Base64 `content` field when present. SES leaves `content` out of messages over 150 KB; the controller then reads the object at key `mail.messageId` from `write-now-support-email-bucket` through the Blobs capability.

### 2.2 The Forward

1. One forward per inbound message, sent through SES v2 to the address in `alertEmail` (`blueprint.config.json`), which is `seththeeke@gmail.com`.
2. From: `"<sender> via WriteNow Support" <noreply@writenow.social>`, where `<sender>` is the original From display name, or its address when it has no name.
3. Reply-To: the original Reply-To when the message has one, otherwise the original From address. Replying in the owner's mail client answers the sender directly.
4. Subject: `[Support] <original subject>`, or `[Support] (no subject)`.
5. Text body: a header block, a separator line, then the original text part. When the message has only HTML, the text body is that HTML converted to plain text with `html-to-text`.

```
From: "Jane Doe" <jane@example.com>
To: support@writenow.social
Date: Sat, 12 Dec 2026 10:19:15 GMT
Subject: Cannot open my letter
Attachments: screenshot.png (182 KB)
SES message id: 0example1message2id3
----------------------------------------
<original text>
```

6. HTML body: the same header block as a two-column table in a bordered box, then the original HTML part, or the original text escaped inside a `white-space: pre-wrap` block when the message has no HTML. Inline images referenced by `cid:` keep working because their parts are attached with the same content ids.
7. Attachments: every original attachment, including inline images, is attached with its file name, content type and content id, while their total stays under 30 MB. Attachments past that total are left off and listed in the header block as `<name> (<size>, not attached; original in write-now-support-email-bucket/<message id>)`.
8. Every forward carries the header `X-WriteNow-Forwarded: support`. A message that already carries it, or whose From is `noreply@writenow.social`, is logged and not forwarded, so a misrouted forward never loops.

### 2.3 Failures

1. A message the parser cannot read is still forwarded: subject `[Support] Unreadable message <message id>`, a body naming the bucket and key of the original, and no attachments.
2. Any other error fails the invocation. SNS retries the Lambda asynchronously (two retries); after the last retry the event goes to the dead-letter queue `WriteNow-SupportMailDLQ-Prod`, and the alarm in section 5 fires. The original stays in the bucket in every case.
3. The controller logs the message id, the sender's domain and the outcome, never the subject, body or full sender address.

## 3. Data Model

No tables. The forwarder reads `write-now-support-email-bucket` and writes nothing.

## 4. API

No public routes. The Lambda is invoked only by SNS.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| Function `WriteNow-SupportMail-Prod`, entry `controller/sns/supportMail/handler.ts`, 512 MB, 60 second timeout, environment `SUPPORT_FORWARD_TO` (from `alertEmail`) and `SUPPORT_MAIL_BUCKET` | `SupportMailForwarder` (new) using `Function` | App, Prod only | `ses:SendEmail` on identity `writenow.social`; `s3:GetObject` on `arn:aws:s3:::write-now-support-email-bucket/*` |
| Lambda subscription on `arn:aws:sns:us-east-1:<account>:SupportEmailForwardingTopic`, the topic referenced by ARN and not owned by any stack | `SupportMailForwarder` | App, Prod only | SNS invoke permission on the function |
| Queue `WriteNow-SupportMailDLQ-Prod`, the function's asynchronous failure destination, SQS managed encryption, TLS only, 14 day retention | `SupportMailForwarder` | App, Prod only | Send from the function |
| Alarms: the `Function` construct's errors and duration alarms; `WriteNow-SupportMailDeadLetters-Prod` on dead-letter queue depth at 1 or more | `Alarm` | App, Prod only | Alert topic |

1. Test has no forwarder, because the account has one active receipt rule set and it belongs to Prod.
2. The topic, the receipt rule set and the bucket remain outside every stack; `docs/specs/02-infrastructure.md` section 2.1 rule 4 names the subscription as the one addition.

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| Email | SES v2, now with display name, reply-to and attachments | Recording sink at `GET /local/recorded/email`, which records the new fields | Recording sink | `APP_EMAIL` |
| Blobs | S3 `GetObject` on `write-now-support-email-bucket` | `backend/.local/blobs/support-mail/` | In-memory map | `APP_BLOBS` |
| Mail parsing | `mailparser` and `html-to-text` in the Lambda | Same libraries | Same libraries | None |

Local-only routes: `POST /local/support-mail` takes a raw RFC 822 message as the request body (`message/rfc822`), wraps it in an SES notification exactly as SNS delivers it, and runs the `supportMail` controller, which forwards to `owner@writenow.test`. `?stored=true` writes the message to the local blob store and leaves `content` out, exercising the over-150 KB path. The forward appears at `GET /local/recorded/email`.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | `backend`: the controller's zod parsing of SNS and SES payloads, the content and S3 paths, the loop guard; the service's forward for plain text, HTML only, multipart with inline images and attachments, no subject, Reply-To precedence, the 30 MB attachment cut, and the unreadable fallback; the SES sender's mapping of display name, reply-to and attachments. `cdk`: Prod synthesizes the function, subscription, grants, failure destination and both alarms; Test synthesizes none of them. |
| Functional | `backend`: fixture messages in `tests/functional/fixtures/support-mail/` (text, HTML with an inline image, a PDF attachment, a malformed message) posted to `POST /local/support-mail`, inline and `?stored=true`, with the recorded forward checked field by field. |
| Integration | None automated: the forwarder runs only on mail arriving in Prod, which no test sends. Leg `SUP-3` verifies it by hand in Prod. |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| Lambda, SNS delivery, SES sends, one queue, two alarms | Under $0.25 at current support volume (fewer than 30 messages a month) |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `SUP-1` | Email capability display name, reply-to and attachments; `mailparser` pinned; `supportMail` service and `controller/sns/supportMail` controller with its composition root; `POST /local/support-mail`; `backend/README.md` layout lists `controller/sns/` | `backend` | Unit and functional as in section 7; integration does not apply (section 7) |
| `SUP-2` | `SupportMailForwarder` construct and its Prod-only wiring in `AppStack` | `cdk` | Unit as in section 7; functional and integration do not apply to a construct with no local runtime |
| `SUP-3` (owner) | After the pipeline deploys Prod: the owner sends a message with an attachment to `support@writenow.social` and confirms the readable forward and a reply reaching the sender; the owner then deletes both email subscriptions on `SupportEmailForwardingTopic`; the appendix records the result | None | Manual Prod verification as stated |

## Appendix: Implementation Progress

### 2026-12-12, `SUP-1`

1. Built the Email capability's `fromName`, `replyTo`, `headers` and `attachments`. The SES sender maps them to a quoted or MIME-encoded display name, `ReplyToAddresses`, and SES v2 `Simple` `Headers` and `Attachments` (with `INLINE` disposition and content id for inline parts); `GET /local/recorded/email` lists attachments by name, type and size, without their bytes.
2. Built `service/supportMail/supportMailForwarder.ts`, `controller/sns/supportMail/handler.ts` and `POST /local/support-mail`. Pinned `mailparser` 3.15.4 and `html-to-text` 10.0.1, the version `mailparser` uses; `mailparser` alone leaves the text empty for an HTML-only message.
3. `mailparser` reads any byte sequence without throwing, so the malformed fixture is forwarded as a message with no subject rather than through the unreadable notice; the unit tests cover the unreadable notice with a failing parser.
4. Gates in `backend`: build, lint with zero warnings, 361 unit tests with the lowest file at 90% functions (`safetyService.ts`, unchanged), and 42 functional tests, 5 of them for support mail.

### 2026-12-12, `SUP-2`

1. Built `cdk/lib/constructs/SupportMailForwarder.ts` and `AppStack.addSupportMail`, which adds it in Prod when `alertEmail` is set. The topic is referenced by ARN, so `WriteNowApp-Prod` owns only the subscription, the function, its invoke permission, its role, the dead-letter queue and the alarm.
2. The dead-letter queue is a plain SQS queue rather than the `Queue` construct, which would add a second queue in front of it, and is named `WriteNow-SupportMailDLQ-Prod` after the project's `<base>DLQ` convention. A failed message alarms through the dead-letter queue alarm; the function's error alarm is the `Function` construct's standard one.
3. cdk-nag findings acknowledged with reasons: `AwsSolutions-SQS3` on the dead-letter queue, and `AwsSolutions-IAM5` on `s3:GetObject` over `write-now-support-email-bucket/*`, whose keys are SES message ids.
4. The handler bundles with the `Function` construct's esbuild settings (ESM, minified, `require` banner) into 1.6 MB without the AWS SDK, loads, and rejects a malformed event with a `ZodError`.
5. Gates in the CDK package: build, lint with zero warnings, 144 unit tests with every file at 90% or more, 2 functional tests.

### 2026-12-12, `SUP-3`

1. Pipeline execution `2e616f0d-d2cf-4015-b018-56eeca8572a5` updated the pipeline and was replaced by `362f61ad-afcb-4f97-8600-6ff2965c5733`, which succeeded in every stage through Prod.
2. In Prod, `WriteNow-SupportMail-Prod` is active, subscribed to `SupportEmailForwardingTopic`, retries twice and fails to `WriteNow-SupportMailDLQ-Prod`.
3. The owner sent a message to `support@writenow.social` and confirmed the readable forward. The function logged one `forwarded` outcome from a `gmail.com` sender at 19:05 UTC; the dead-letter queue held no messages.
4. The topic's two email subscriptions remain until the owner deletes them, because the agent's read-only key has no `SNS:Unsubscribe` permission. Until then each support message arrives twice: the readable forward and the raw notification.
