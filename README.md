# WriteNow

Status: Rewrite in progress, 2026-12-02.

WriteNow is an online letter service at `writenow.social`: write a letter on designed stationery in a handwriting font, share it by link, secret code or QR code, now or on a date, and read it on the web or in the iOS app. This repository holds the full rewrite of the 2022 system on the blueprint layout. What gets built is in `docs/brief.md` and `docs/specs/`; how work is done is in `AGENTS.md` and `docs/standards/`. The legacy system and its data are described in `docs/legacy/README.md`.

## Quick Start

Prerequisites: macOS, Node.js 22 (`brew install node@22`, then put `/opt/homebrew/opt/node@22/bin` first on `PATH`; Vitest 5 does not run on Node.js 23), Python 3, Git, the AWS CLI v2 with the `writenow` profile, and Claude Code. Xcode only for the iOS app.

1. Clone the repository and run `npm run setup`: it activates the git hooks and installs every package. `npm run check` passes.
2. Install Playwright's browser once: `npx --prefix web-app playwright install chromium`.
3. `npm run dev` starts the local stack: the API on `http://localhost:4000` and the web app on `http://localhost:5173`. `http://localhost:5173/health` shows `OK` and `LOCAL`. Nothing in this mode needs AWS.
4. `npm run verify` runs every gate in every package, the same gates the pipeline runs.
5. Build the next leg: tell the agent "Build the next leg". The order is in `docs/specs/README.md`.

## Stages

| Stage | Web | API |
|---|---|---|
| Local | `http://localhost:5173` | `http://localhost:4000` |
| Test | `https://test.writenow.social` | `https://api.test.writenow.social` |
| Prod | The CloudFront default URL until the cutover, then `https://writenow.social` | The API default URL until the cutover, then `https://api.writenow.social` |

The pipeline `WriteNow` (stack `WriteNowPipeline`) runs every day at 10:00 UTC and on demand; a push never starts it. Start a run with `aws codepipeline start-pipeline-execution --name WriteNow --profile writenow`, and follow it with `node scripts/watch-pipeline.mjs --until Prod`.

## Working With Agents

`AGENTS.md` is the one set of agent rules. Claude Code reads `CLAUDE.md` (which imports `AGENTS.md`) and the skills in `.claude/skills/`; `.claude/settings.json` sets the session's AWS profile and runs the AWS profile guard before every shell command. Cursor reads `.cursor/rules/blueprint.mdc` and runs the same guard.

## Commands

| Command | Does |
|---|---|
| `npm run configure` | Changes `blueprint.config.json` and everything derived from it |
| `npm run check` | Writing check, directory lock, AWS profile check |
| `npm run lint`, `npm test`, `npm run build`, `npm run test:functional` | Each gate across every package |
| `npm run verify` | Every gate in every package |
| `npm run dev` | The local stack; `npm run dev:aws` with real AWS AI services |
| `npm run coverage:rollup` | `build/coverage/index.html` across packages |
| `node scripts/watch-pipeline.mjs --until Test` | Follows the pipeline, read-only |
