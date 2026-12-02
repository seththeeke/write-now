# Runbook: Local Providers

Status: Runbook. What a developer machine needs for each local implementation in `docs/standards/local-development.md`. The `ci` preset needs only Node.js 22; everything else is optional, and `GET /local/status` reports what is missing.

| Provider | Setup | Notes |
|---|---|---|
| Node.js 22 | `nvm install` at the repository root (reads `.nvmrc`) | Required |
| Python 3 | Preinstalled on macOS | Runs the AWS profile guard and the Swift coverage check |
| Claude Code (`APP_LLM=claude-code`) | Install Claude Code and sign in; `claude --version` prints a version | Local AI calls use the developer's Claude plan. Model from `APP_CLAUDE_MODEL` |
| Anthropic API (`APP_LLM=claude-api`) | `export ANTHROPIC_API_KEY=...` in the shell, or the key alone in `backend/.local/anthropic-api-key` | Pay-as-you-go billing. Never committed |
| AWS providers (`local-aws` presets) | `aws sso login --profile <profile>` | Calls real Bedrock, Transcribe, Polly with the project profile |
| Playwright browsers | `npx playwright install chromium` in `web-app/` | For `test:functional` and `test:integration` |
| macOS speech recognition | `npm run setup:speech:macos` in `backend/` (Xcode command line tools) | On-device; the first use asks for speech recognition permission |
| whisper.cpp | `npm run setup:speech:whisper` in `backend/`: `brew install whisper-cpp` and the `ggml-base.en.bin` model | About 142 MB |
| Kokoro text to speech | `npm run setup:speech:kokoro` in `backend/`: a Python virtual environment with `kokoro-onnx` and its model files | About 350 MB |
| Xcode tools | `brew install xcodegen swiftlint` | For `mobile-app/` |

Rows for speech exist when a spec adds those capabilities. Each spec that adds a local provider adds its row here.
