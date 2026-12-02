# Blueprint

Status: Blueprint, 2026-11-27.

A starting point for full-stack AWS projects built with AI coding agents. Fork it, add AWS credentials, and an agent takes you from an idea to a web app (and optionally an iOS app) on a serverless backend, deployed to Test and Prod by a self-mutating pipeline, in about an hour of mostly unattended work.

The blueprint holds rules, procedures and deterministic tooling, not application code. The agent generates each package from its standard on the first run, so nothing locks in before the project needs it.

## What You Get

1. Rules enforced by tools: a directory lock, a 90% per-file coverage gate, strict TypeScript, shared lint rules with tests, a writing check for declarative docs, and an AWS profile guard on every agent shell command (`docs/standards/enforcement.md`).
2. One fixed layout: `backend/`, `web-app/`, `mobile-app/`, `cdk/`, `docs/` (`docs/standards/repository-layout.md`).
3. Local first: the whole stack runs on your machine with `npm run dev`, with in-memory storage and your own Claude Code standing in for Bedrock, switchable by preset to real AWS services (`docs/standards/local-development.md`).
4. Unit, functional and integration tests in every package (`docs/standards/testing.md`).
5. Specs broken into legs, one commit each (`docs/standards/specs-and-legs.md`).
6. AWS defaults: one account, Test and Prod stages, stateful and app stacks, project constructs, CloudFront hosting, an HTTP API on Lambda, DynamoDB, Cognito, CodePipeline, a budget (`docs/standards/aws.md`).
7. Playbooks for every recurring task and runbooks for the manual steps (`docs/README.md`).

## Quick Start

Prerequisites: macOS, Node.js 22 (`nvm install`), Python 3, Git, the AWS CLI v2, a GitHub account, and Claude Code or Cursor. Xcode only for the iOS app.

1. Fork this repository and clone your fork.
2. `npm run setup` activates the git hooks. `npm run check` passes.
3. Set up an AWS account and a named CLI profile: `docs/runbooks/aws-account-setup.md`. Request the new-account limits in its section 5 now; they can take a day.
4. Open your agent in the repository and say: "Start a new project." It runs `docs/playbooks/start-a-project.md`: it configures the project, interviews you into `docs/brief.md`, and writes the spec index.
5. Say: "Build the walking skeleton." It runs `docs/playbooks/walking-skeleton.md`, creating each package and a health check end to end. Run `npm run dev` and open `http://localhost:5173/health`.
6. The agent walks you through the first deploy: CDK bootstrap, the GitHub connection (`docs/runbooks/github-connection.md`), and the pipeline stack. The pipeline then deploys Test and Prod on every push.
7. When you have a domain: "Register a domain" (`docs/runbooks/register-domain.md`).

From there, each feature is a spec ("Write a spec for ...") and a series of legs ("Build the next leg").

## Working With Agents

`AGENTS.md` is the one set of agent rules, and every agent-specific file points at it and at `docs/`:

| Agent | Reads | Hooks |
|---|---|---|
| Claude Code | `CLAUDE.md` (imports `AGENTS.md`), skills in `.claude/skills/` | `.claude/settings.json`: session AWS profile, AWS profile guard |
| Cursor | `.cursor/rules/blueprint.mdc`, `AGENTS.md` | `.cursor/hooks.json`: AWS profile guard |
| Others | `AGENTS.md` | None; `npm run check` still enforces the profile in scripts |

Delete the files of agents you do not use: `CLAUDE.md` and `.claude/`, or `.cursor/`.

## Making It Yours

1. `npm run configure -- --help` lists every setting: names, AWS profile, region, domain, alert email, repository, budget, packages.
2. Drop a package you do not need: `npm run configure -- --remove-package mobile-app`, then `git rm -r mobile-app`.
3. The standards are defaults. A spec may choose differently, including services from another cloud, by stating the choice, its cost and its local implementation.

## Commands

| Command | Does |
|---|---|
| `npm run configure` | Changes `blueprint.config.json` and everything derived from it |
| `npm run check` | Writing check, directory lock, AWS profile check |
| `npm run lint`, `npm test`, `npm run build`, `npm run test:functional` | Each gate across every package that exists |
| `npm run verify` | Every gate in every package |
| `npm run dev` | The local stack; `npm run dev:aws` with real AWS AI services |
| `npm run coverage:rollup` | `build/coverage/index.html` across packages |
| `node scripts/watch-pipeline.mjs --until Test` | Follows the pipeline, read-only |
