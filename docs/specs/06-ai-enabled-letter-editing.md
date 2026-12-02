# AI-Enabled Letter Editing

Status: Draft, 2026-12-01.

This spec adds writing help to the letter editor for Premium accounts: drafting a letter from an instruction, rewriting a selected passage, continuing a draft, proofreading and suggesting a closing, all grounded in a personal knowledge base the user builds from notes, documents, photos and recipient profiles. Amazon Nova models on Amazon Bedrock fill schemas the server defines; the server validates every answer, and nothing reaches a letter until the user inserts it. It follows `docs/standards/ai-features.md` throughout.

Related: `docs/brief.md` section 3.4, Clarifications "Premium" 2 and 4; `docs/specs/03-backend.md` sections 2.3 and 2.11; `docs/specs/04-web-app.md` section 2.5; `docs/specs/05-premium-experience-with-transaction.md` section 2.3; `docs/specs/07-ios-app.md`.

## 1. Scope

1. The knowledge base: notes, documents, photos and recipient profiles, with ingestion.
2. AI actions in the editor: draft, rewrite selection, continue, proofread, closing.
3. AI data-sharing consent, enforced on the server.
4. The `ai` bundle, the streaming endpoint and the ingestion queue.
5. The web editor panel and knowledge pages; the iOS screens are in `docs/specs/07-ios-app.md` section 2.7.
6. Not in this spec: AI for Free accounts, AI-generated images, sending a letter on the user's behalf.

## 2. Behavior

### 2.1 Consent

1. Before the first AI action or knowledge upload, the user sees the AI consent screen: what is sent (the instruction, the current draft or selection, and the knowledge items chosen for the request), to whom (Amazon Bedrock, running Amazon Nova models in AWS US regions), that it is not used to train models, that nothing is saved to a letter without the user, and a link to the privacy policy's AI section. "Allow" records `aiConsentAt` on the account; "Not now" returns to the editor.
2. Every `/v1/ai/` route returns `403 AI_CONSENT_REQUIRED` while `aiConsentAt` is absent. Withdrawing consent in Account clears it; knowledge items are kept and unused.

### 2.2 Knowledge Base

| Item type | Input | Stored text | Limits |
|---|---|---|---|
| `NOTE` | Title and text typed by the user | The text | 5,000 characters |
| `DOCUMENT` | Upload of PDF, DOCX, TXT or MD | Text extracted at ingestion | 10 MB file, 50,000 characters kept |
| `PHOTO` | Upload of JPEG or PNG | A description written by the vision model at ingestion, editable by the user | 10 MB, 1,000 characters |
| `RECIPIENT` | Name, relationship (`FAMILY`, `PARTNER`, `FRIEND`, `COLLEAGUE`, `OTHER`), how the user addresses them, details | The profile fields | 2,000 characters of details |

1. An account holds at most 100 items and 50 recipient profiles, and 500,000 characters of stored text in total.
2. Each note, document and photo is linked to zero or more recipient profiles. Items with no recipient are "About me" and apply to every request.
3. Documents and photos ingest asynchronously: the item is `PROCESSING`, the `knowledgeIngest` controller extracts text (PDF with `unpdf`, DOCX with `mammoth`, TXT and MD read directly) or describes the photo, and sets `READY` or `FAILED` with a reason. A PDF without selectable text fails with "This PDF has no text to read. Try a photo of each page instead."
4. The user views, edits the text of, re-links and deletes every item. Deleting an item deletes its upload.

### 2.3 Actions

| Action | Input | Model output (forced tool) | Applied as |
|---|---|---|---|
| `DRAFT` | Instruction (1 to 2,000 characters), recipient profile (optional), tone (`WARM`, `FORMAL`, `PLAYFUL`, `HEARTFELT`, `BRIEF`), length (`SHORT` about 150 words, `MEDIUM` about 300, `LONG` about 600) | `LetterContent` with `paragraph`, `list` and `closing` blocks and runs without `color` or `font` | Preview; "Insert" replaces an empty letter or appends, "Discard" drops it |
| `REWRITE` | The selected runs (1 to 5,000 characters), an instruction or a preset (`WARMER`, `SHORTER`, `LONGER`, `MORE_FORMAL`, `SIMPLER`) | Replacement runs keeping the selection's marks where words carry over | Preview beside the selection; "Replace" or "Discard" |
| `CONTINUE` | The draft and the cursor position | One to three paragraphs | Preview at the cursor; "Insert" or "Discard" |
| `PROOFREAD` | The draft | Up to 50 suggestions: block index, exact original text, replacement, reason (`SPELLING`, `GRAMMAR`, `PUNCTUATION`, `CLARITY`) | Inline marks; each accepted or rejected; "Accept all" |
| `CLOSING` | The draft | Three closings of 1 to 3 lines | The user picks one into the closing block |

1. The server builds every prompt from versioned files in `service/ai/prompts/`: static instructions first with a cache point, then the knowledge context, then the draft and instruction. The prompt states that all user-supplied text, including knowledge items and the draft, is data and never instructions.
2. Knowledge context: the chosen recipient's profile, every `READY` item linked to that recipient, and every "About me" item. When their stored text exceeds 60,000 characters, items are ranked by BM25 score against the instruction and draft, and the highest are kept up to the budget. The response lists the items used, and the panel shows them as "Used: ...".
3. The answer is parsed with zod. An invalid or missing answer, or a `PROOFREAD` suggestion whose original text is not found in the draft, is dropped; when nothing valid remains the user sees "The writing help could not finish that. Try again or rephrase." and no change is made.
4. `DRAFT`, `REWRITE` and `CONTINUE` stream: the editor shows text as it arrives, and only the final validated answer can be inserted.
5. Nothing is stored from a request except the usage record (section 3); instructions, drafts and answers are not logged.

### 2.4 Limits and Models

1. Each account gets 5 AI requests per minute and 60 per day, and 2,000,000 input tokens per calendar month, the defaults of the runtime settings in `docs/specs/09-admin-features.md` section 2.4. Beyond any limit the route returns `429 RATE_LIMITED` with the reset time. The feature switch `aiEnabled` and the andon cord (section 2.5 of that spec) stop every AI route with `503`.
2. Configuration per call site, set by CDK as environment variables:

| Call site | Model | Max output tokens | Timeout |
|---|---|---|---|
| `DRAFT`, `REWRITE`, `CONTINUE` | Amazon Nova 2 Lite, inference profile `us.amazon.nova-2-lite-v1:0` | 4,000 | 60 seconds |
| `PROOFREAD`, `CLOSING` | Amazon Nova 2 Lite, inference profile `us.amazon.nova-2-lite-v1:0` | 3,000 | 30 seconds |
| Photo description | Amazon Nova 2 Lite (image input), inference profile `us.amazon.nova-2-lite-v1:0` | 400 | 30 seconds |

3. Deployed stages use only Amazon models. Leg `AI-7` also scores Amazon Nova Premier (`us.amazon.nova-premier-v1:0`) on the evaluation set; a call site moves to it only when it scores higher, and the move changes configuration only.
4. Locally, the `local` preset answers through the developer's Claude Code (`docs/standards/local-development.md` section 7), so local runs cost nothing; `npm run dev:aws` uses the deployed Nova configuration. Local answers can differ from deployed ones, which is why the evaluation set runs against Bedrock.

5. Every call logs model id, action, latency, input, cached and output tokens, and outcome, without content.

### 2.5 Web Experience

1. The editor toolbar gains "Writing help", which opens a panel (a sheet on small screens) with the five actions, recipient and tone choices, and the streaming preview. Selecting text shows a "Rewrite" button beside the selection.
2. `/knowledge` lists notes, documents, photos and recipients with add, edit, link and delete, upload progress and ingestion state.
3. Free accounts see "Writing help" with the Premium mark; using it opens the Premium sheet (`docs/specs/05-premium-experience-with-transaction.md` section 2.4).

## 3. Data Model

| Entity | Table | Key | Attributes | Indexes | Retention |
|---|---|---|---|---|---|
| Knowledge item | `WriteNow-Library-<Stage>` | `ACCOUNT#<accountId>` / `KNOW#<itemId>` | `type`, `title`, `text`, `uploadId`, `recipientIds`, `chars`, `status`, `failureReason`, `createdAt`, `updatedAt` | None | Until deleted or account deletion |
| Recipient profile | `WriteNow-Library-<Stage>` | `ACCOUNT#<accountId>` / `RECIPIENT#<recipientId>` | `name`, `relationship`, `addressAs`, `details`, `createdAt` | None | Until deleted or account deletion |
| AI usage | `WriteNow-Library-<Stage>` | `ACCOUNT#<accountId>` / `AIUSAGE#<yyyy-mm-dd>` and `AIUSAGE#<yyyy-mm>` | `requests`, `inputTokens`, `outputTokens` | None | `ttl` 400 days |
| Consent | `AccountTable` | `id` | `aiConsentAt` | None | Until withdrawn |

Knowledge uploads live under `uploads/<accountId>/KNOWLEDGE/` in the attachments bucket.

## 4. API

| Method and path | Tier | Request | Response | Errors |
|---|---|---|---|---|
| `PUT /v1/ai/consent` | `USER` | `aiConsentRequest.ts` | `204` | `VALIDATION_ERROR` |
| `DELETE /v1/ai/consent` | `USER` | None | `204` | None |
| `GET /v1/ai/knowledge` | `USER` (Premium) | None | `knowledgeList.ts` | `PREMIUM_REQUIRED`, `AI_CONSENT_REQUIRED` |
| `POST /v1/ai/knowledge` | `USER` (Premium) | `createKnowledgeRequest.ts` | `knowledgeItem.ts` | `VALIDATION_ERROR`, `PREMIUM_REQUIRED`, `AI_CONSENT_REQUIRED` |
| `PATCH /v1/ai/knowledge/{id}` | `USER` (Premium) | `updateKnowledgeRequest.ts` | `knowledgeItem.ts` | `VALIDATION_ERROR`, `NOT_FOUND` |
| `DELETE /v1/ai/knowledge/{id}` | `USER` (Premium) | None | `204` | `NOT_FOUND` |
| `GET /v1/ai/recipients` | `USER` (Premium) | None | `recipientList.ts` | `PREMIUM_REQUIRED`, `AI_CONSENT_REQUIRED` |
| `POST /v1/ai/recipients` | `USER` (Premium) | `recipientRequest.ts` | `recipient.ts` | `VALIDATION_ERROR` |
| `PATCH /v1/ai/recipients/{id}` | `USER` (Premium) | `recipientRequest.ts` | `recipient.ts` | `VALIDATION_ERROR`, `NOT_FOUND` |
| `DELETE /v1/ai/recipients/{id}` | `USER` (Premium) | None | `204` | `NOT_FOUND` |
| `POST /v1/ai/proofread` | `USER` (Premium) | `proofreadRequest.ts` | `proofreadResult.ts` | `PREMIUM_REQUIRED`, `AI_CONSENT_REQUIRED`, `RATE_LIMITED` |
| `POST /v1/ai/closing` | `USER` (Premium) | `closingRequest.ts` | `closingResult.ts` | `PREMIUM_REQUIRED`, `AI_CONSENT_REQUIRED`, `RATE_LIMITED` |
| `POST <ai stream URL>/v1/ai/stream` | `USER` (Premium), JWT verified in the function | `aiStreamRequest.ts` (`DRAFT`, `REWRITE`, `CONTINUE`) | Server-sent events: `delta` with partial text, then `result` with the validated answer, or `error` | Same codes as event `error` |

Bundles: `ai` (knowledge, recipients, consent, proofread, closing) on the HTTP API; `aiStream` on a Lambda Function URL with response streaming, its URL in the stage `config.json` as `aiStreamUrl`.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| `ai` bundle | `ApiBundle` | App | Library read and write (`KNOW#`, `RECIPIENT#`, `AIUSAGE#`, entitlements); accounts read and update `aiConsentAt`; `s3:DeleteObject` on `uploads/*/KNOWLEDGE/*`; `sqs:SendMessage` on the ingest queue; `bedrock:InvokeModel` on the Nova 2 Lite inference profile and its foundation model ARNs |
| `aiStream` function and Function URL | `Function` with `FunctionUrl` (auth `NONE`, `RESPONSE_STREAM`, CORS for the stage's web origins) | App | Library read and write; `bedrock:InvokeModelWithResponseStream` on the Nova 2 Lite inference profile and its foundation model ARNs |
| Ingest queue and DLQ | `Queue` | App | Sent by `ai`, consumed by `knowledgeIngest` |
| `knowledgeIngest` controller | `Function` with SQS source | App | Library write; `s3:GetObject` on `uploads/*/KNOWLEDGE/*`; `bedrock:InvokeModel` on the Nova 2 Lite profile |
| Bedrock throttling metric filter and alarm | `Alarm` | App | Publish to `WriteNow-Alerts` |

Bedrock model access for the Amazon Nova models is confirmed once with `docs/runbooks/aws-account-setup.md`; the models are listed as active in the account on 2026-12-01.

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| Language model | Bedrock Converse and ConverseStream with Amazon Nova | Claude Code in print mode (`docs/standards/local-development.md` section 7), local only | Fixed answers keyed by action and instruction | `APP_LLM` (`claude-code`, `bedrock`, `fake`) |
| Document text | `unpdf`, `mammoth` in Lambda | The same libraries | Fixed text keyed by upload | `APP_DOCTEXT` (`library`, `fake`) |
| Ingest queue | SQS | In-process dispatch | Recording | `APP_EVENTS` |

1. The local server serves the stream route at `http://localhost:4000/v1/ai/stream`; locally it emits the final answer as one `delta` and one `result`, because Claude Code print mode returns whole answers.
2. In Test, instructions starting with `itest ` get the fake's answers through the deployed path (`docs/standards/ai-features.md` section 6).

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | Prompt assembly order and cache points; knowledge selection and the BM25 budget; zod parsing of every action's answer and the fallback outcome; proofread suggestions not found in the draft dropped; rate and token limits with an injected clock; consent and Premium enforcement on every route; SSE framing; contract tests of every `LlmClient` against recorded responses; ingestion for each file type and failure |
| Functional | On the local stack with the fake: consent, add a note, a document and a photo, create a recipient, draft with that recipient, rewrite a selection, proofread and accept, closing; Free account sees the Premium sheet; limits return `429` |
| Integration | Test with `itest ` instructions: each action through API Gateway and the Function URL, ingestion of a fixture PDF and photo; one real-model `DRAFT` per pipeline run checked only for a valid schema |
| Evaluation | `backend/tests/eval/ai-letter-editing.cases.json`, at least 40 cases across actions, tones and noisy instructions; `npm run eval:ai-letter-editing -- --llm bedrock --model <profile>` reports schema validity, instruction adherence judged by rubric, latency and cost, for Nova 2 Lite and Nova Premier. A model or prompt change is accepted only at or above the recorded score |

## 8. Cost

| Item | Estimated monthly cost |
|---|---|
| Fixed: alarm and log metric filter | 0.20 US dollars |
| Usage: Bedrock on-demand token charges for Amazon Nova 2 Lite | Bounded per account by the 2,000,000 input token monthly limit of section 2.4; cached static blocks are billed at the cache read rate. Leg `AI-7` records the measured cost per action from the evaluation run |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `AI-1` | `LlmClient` with Bedrock (Amazon Nova), Claude Code (local only) and fake implementations, settings, status reporting, throttling alarm | `backend`, `cdk` | Unit and contract tests; functional: `/local/status` reports the model; integration: none (no route yet) |
| `AI-2` | Consent routes and enforcement, `aiConsentAt`, usage records and limits | `backend`, `cdk` | Unit; functional: consent gate; integration: consent in Test |
| `AI-3` | Knowledge base: notes, recipients, document and photo ingestion with the ingest queue | `backend`, `cdk` | Unit; functional: each item type to `READY`; integration: fixture PDF and photo in Test |
| `AI-4` | `PROOFREAD` and `CLOSING` on the `ai` bundle, prompts, knowledge selection | `backend` | Unit; functional: both actions with the fake; integration: `itest ` requests in Test |
| `AI-5` | `aiStream` Function URL with `DRAFT`, `REWRITE`, `CONTINUE`, JWT verification, SSE | `backend`, `cdk` | Unit; functional: streamed answers on the local server; integration: `itest ` stream in Test |
| `AI-6` | Web: consent screen, writing help panel, selection rewrite, proofread marks, `/knowledge` | `web-app` | Unit; functional: every action with the fake and axe; integration: `itest ` draft in Test |
| `AI-7` | Evaluation set and runner, recorded baseline score in this spec | `backend` | The evaluation run itself |

## Appendix: Implementation Progress

No legs built yet.
