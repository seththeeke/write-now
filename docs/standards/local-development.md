# Local Development

Status: Standard.

The whole system runs end to end on a developer machine. The local stack is the first place every feature runs, and it exists before any AWS resource for that feature is built.

## 1. Principles

1. One command starts the system: `npm run dev` at the root starts the backend local server and the web app's dev server.
2. The local server runs the same Lambda handlers, controllers, services and route lists that deploy to AWS. Only the implementations behind provider interfaces differ.
3. Every external dependency is a capability: an interface with an AWS implementation, at least one local implementation, and a fake. Each capability is chosen independently, so any mix runs the same business logic, for example in-memory storage with real Bedrock.
4. Every DAO has an in-memory implementation that passes the same contract suite as its DynamoDB implementation.
5. The default `local` preset needs no AWS account, no Docker and no network beyond what a local provider itself uses.
6. A provider that is not set up is reported by `GET /local/status`, and the server falls back to its fake rather than failing to start.

## 2. Capabilities and Presets

Each capability is chosen by an environment variable. A preset sets all of them, and any variable set explicitly overrides its preset.

| Variable | Values |
|---|---|
| `APP_PRESET` | `local` (default), `local-aws`, `local-aws-auth`, `ci` |
| `APP_STORAGE` | `memory`, `dynamodb-test` (the Test stage's tables) |
| `APP_LLM` | `claude-code`, `claude-api`, `bedrock`, `fake` |
| `APP_AUTH` | `mock`, `cognito-test` |
| `APP_EMAIL` | `recording`, `ses` |
| `APP_<CAPABILITY>` | One variable per capability a spec adds, for example `APP_SPEECH_IN` and `APP_SPEECH_OUT` |

| Preset | Storage | Language model | Auth | Email | Other capabilities |
|---|---|---|---|---|---|
| `local` | `memory` | `claude-code` | `mock` | `recording` | Local implementations |
| `local-aws` | `memory` | `bedrock` | `mock` | `recording` | AWS implementations |
| `local-aws-auth` | `memory` | `bedrock` | `cognito-test` | `recording` | AWS implementations |
| `ci` | `memory` | `fake` | `mock` | `recording` | Fakes |

1. `local-aws` and `local-aws-auth` call AWS with the project profile; `npm run dev:aws` and `npm run dev:aws-auth` set it. Credentials stay in the developer's `~/.aws`.
2. `ci` needs nothing beyond Node.js and is what the functional tests and GitHub Actions run.
3. Settings are parsed with zod at startup (`backend/src/local/settings.ts`); an invalid value stops the server with a message naming it.

## 3. Local Server

`backend/src/local/` holds the local server. It is never bundled into a Lambda, and a lint rule stops anything outside it from importing it.

1. A `node:http` server on `http://localhost:4000` serves every route in the backend route lists, plus the local-only routes below. `npm run dev:server` in `backend/` starts it.
2. Each request becomes an API Gateway HTTP API payload 2.0 event and goes to the same handler the route's Lambda uses. The handler's result becomes the HTTP response.
3. The composition root `backend/src/local/providers.ts` builds every provider and service once per process from the settings, so state lasts until the server stops. Nothing else constructs a provider.
4. CORS allows the local web origins `http://localhost:5173` and `http://localhost:4173`.

| Local-only route | Purpose |
|---|---|
| `GET /local/status` | The preset, the implementation chosen for each capability, and whether each is available |
| `POST /local/reset` | Clears all in-memory state, for tests |
| `POST /local/seed` | Loads a named fixture data set, or fixes the seed of generated data, so tests and manual checks start from a known state |
| `GET /local/recorded/<capability>` | What a recording provider captured (sent emails, spoken text, published events), for automation that cannot see or hear the output |

## 4. Root Launcher

`npm run dev` (`scripts/dev.mjs`) first stops any local process of this checkout still running: a local server or Vite whose command line names this checkout, or anything listening on ports 4000, 5173 or 4173 whose working directory is inside it. It then starts `dev:server` in `backend/` and `dev` in `web-app/`, prefixes their output with `[api]` and `[web]`, and stops both on Ctrl-C or when either exits. `npm run dev -- --dry-run` lists what it would stop. `npm run dev -- --preset <name>` selects a preset.

## 5. Identity

1. Locally, the caller comes from the development header `x-dev-caller: <tier>:<id>` (for example `user:alice`, `admin:root`), defaulting to a fixed local user.
2. The local server writes the caller into the same request context fields the deployed authorizer fills (JWT claims, or the IAM identity for Identity Pool callers), so `resolveCaller` has no local branch and tier checks run unchanged.
3. Only the local server reads the header. A unit test asserts deployed handlers ignore it.
4. `local-aws-auth` signs in against the Test stage's Cognito: `npm run dev:aws-auth` writes the git-ignored `web-app/public/config.local.json` override and passes the Test pool to the local server, which verifies the token.

## 6. Local Replacements for AWS

| AWS service | Local implementation | Fake for unit and `ci` |
|---|---|---|
| DynamoDB | In-memory DAO per entity | The same in-memory DAO |
| Bedrock | The developer's Claude Code (`claude-code`), or the Anthropic API (`claude-api`) | Fixed responses keyed by input |
| Cognito | Development caller header | Development caller header |
| S3 | A directory under `backend/.local/blobs/` | In-memory map |
| SQS, SNS, EventBridge | In-process dispatch: a publish calls the subscribed controller directly | Recording publisher |
| EventBridge Scheduler | `POST /local/run/<job>` runs a scheduled controller on demand | Direct call in tests |
| Step Functions | The workflow's steps called in order by an in-process runner | The same runner |
| SES | Recording email sink at `GET /local/recorded/email` | Recording sink |
| Transcribe | macOS speech recognition, or whisper.cpp | Typed text only |
| Polly | Kokoro, or the browser's speech synthesis | Recording speech output |

Setup for each local provider that needs a binary or model is a package script, `npm run setup:<capability>` in `backend/`, writing into the git-ignored `backend/.local/`. `docs/runbooks/local-providers.md` lists them.

## 7. Claude in Place of Bedrock

Deployed stages call Bedrock. Locally, the `claude-code` implementation of `LlmClient` runs the developer's own Claude Code, so local AI turns use the developer's Claude plan instead of pay-as-you-go API billing.

1. Each call is one print-mode run: `claude -p <user message> --output-format json --json-schema <tool input schema> --system-prompt <static blocks> --tools "" --model <model> --effort low --no-session-persistence --strict-mcp-config --setting-sources ""`.
2. The process runs in a temporary directory outside the repository, so no project context loads.
3. The answer is read from `structured_output` in the JSON result and validated with the same zod schema as every other implementation. Token counts come from `usage`.
4. The model comes from `APP_CLAUDE_MODEL` (default `claude-haiku-5-5`), the executable from `APP_CLAUDE_BIN` (default `claude`). The timeout is 30 seconds.
5. Without Claude Code installed and signed in, `GET /local/status` reports the language model unavailable and the fake answers.
6. `claude-api` uses the Anthropic TypeScript SDK with the same forced tool. The key comes from `ANTHROPIC_API_KEY` or the git-ignored `backend/.local/anthropic-api-key`, and is never committed.

## 8. Web App

1. Locally, `web-app/public/config.json` sets `apiUrl` to `http://localhost:4000`, and the web app runs its live services against the local server.
2. `npm run dev:memory` in `web-app/` builds with `VITE_DATA_MODE=memory`, replacing every service with its in-memory implementation and `test-data/`, for prototyping without a backend.

## 9. Mobile App

1. The Debug configuration reads `API_BASE_URL` from `mobile-app/Config/Debug.xcconfig`. A git-ignored `Config/Local.xcconfig` overrides it with `http://localhost:4000` for the simulator, or the Mac's LAN address for a device.
2. The app target contains no mock data or development toggles. Running it locally means pointing it at the local server.

## 10. Agents on the Local Stack

An agent verifies a change on the local stack the same way a developer does: it starts `npm run dev -- --preset ci` (or `local`), drives the web app with browser automation or Playwright, resets state with `POST /local/reset`, and reads what recording providers captured from `GET /local/recorded/<capability>`.
