# Agent Instructions

These instructions bind every AI coding agent working in this repository. Claude Code loads them through `CLAUDE.md`, Cursor through `.cursor/rules/blueprint.mdc`, and other agents read this file directly. This file governs how work is done. What gets built lives in `docs/brief.md` and `docs/specs/`.

## 1. Read First

| Order | File | Holds |
|---|---|---|
| 1 | `blueprint.config.json` | Project name, AWS profile and region, domain, alert email, repository, packages |
| 2 | `docs/brief.md` | The product brief and its binding Clarifications appendix (absent until `docs/playbooks/start-a-project.md` runs) |
| 3 | `docs/specs/README.md` | Every spec and the order its legs run in |
| 4 | The package `README.md` of each package you touch | That package's layout, rules and commands |
| 5 | The standards in `docs/standards/` that the task touches | The rules below, in full |

## 2. Binding Rules

1. Rules over judgment. Linters, type checks, coverage gates, build failures and the scripts in `scripts/` decide before any agent does. When a gate fails, change the code, not the gate. Never lower a threshold, add a lint suppression, exclude a file from coverage or weaken a guard without the owner's approval in this session. `docs/standards/enforcement.md`
2. Directory lock. Code goes only into the packages listed in `blueprint.config.json`, following each package's `README.md`. A new top-level directory, package, stack, Lambda bundle or table needs a committed spec change first. `docs/standards/repository-layout.md`
3. Definition of done. For every affected package, after the last change, in this run: build succeeds, lint passes with zero warnings, unit tests pass with every file at 90% or more coverage, and functional tests pass. A gate that cannot run makes the task partial, and the report names the gate. `docs/standards/definition-of-done.md`
4. Three test tiers. Unit tests mock every dependency. Functional tests run real units together locally. Integration tests run against real, deployed dependencies. `docs/standards/testing.md`
5. Local first. The whole system runs on a developer machine with `npm run dev`. Every external dependency sits behind an interface with a local implementation and a fake, chosen by preset. `docs/standards/local-development.md`
6. AWS. Every `aws`, `cdk` and `sam` command passes `--profile <aws.profile>` from the config; a guard hook blocks anything else. Any command that creates, changes or deletes AWS resources needs the owner's explicit confirmation immediately before each run. Prefer letting the pipeline deploy. `docs/standards/aws.md`
7. Specs decide. Do not re-decide what a spec or the brief states. When a task conflicts with a spec, propose the spec change first. When a spec is silent on a product decision, ask the owner. Technical defaults come from the standards. `docs/standards/specs-and-legs.md`
8. Legs. Specs break work into legs. Each leg is one commit that leaves every gate green. `docs/standards/specs-and-legs.md`
9. Declarative writing. Docs state what the system does, not the options behind it. No emojis anywhere. `npm run check` enforces the mechanical part. `docs/standards/writing.md`
10. Commits. Commit only when asked or when executing a leg, in the form `[<type>] - <LEG-ID>: <message>`. Never commit secrets. `docs/standards/git-workflow.md`

## 3. Procedures

When a request matches a row, follow that playbook step by step.

| Request | Playbook |
|---|---|
| Start a new project from this blueprint | `docs/playbooks/start-a-project.md` |
| Stand up the first deployable slice | `docs/playbooks/walking-skeleton.md` |
| Write or change a spec | `docs/playbooks/write-a-spec.md` |
| Build the next leg | `docs/playbooks/execute-a-leg.md` |
| Add an external dependency (a database, model, speech or email service) | `docs/playbooks/add-a-capability.md` |
| Ship a change and verify it in Test | `docs/playbooks/ship-and-verify.md` |
| Record work for later | `docs/playbooks/log-backlog-item.md` |
| Review a change | `docs/playbooks/review-code.md`, `docs/playbooks/review-product.md` |
| Investigate a production problem | `docs/playbooks/investigate-production.md` |
| Register or attach a domain | `docs/runbooks/register-domain.md` |

Manual steps that only the owner can do (accounts, payments, console authorizations) live in `docs/runbooks/`. An agent walks the owner through them and runs the parts that need no human.

## 4. Commands

| Command | Does |
|---|---|
| `npm run setup` | Activates the git hooks and installs every package |
| `npm run configure -- <flags>` | Changes `blueprint.config.json` and the files derived from it; never edit those values by hand |
| `npm run check` | Writing check, directory lock, AWS profile check |
| `npm run lint` / `npm test` / `npm run build` / `npm run test:functional` | The gate across every package that exists |
| `node scripts/run-packages.mjs <script> --only <a,b>` | One gate in the named packages only |
| `npm run verify` | Every gate in every package |
| `npm run dev` | The local stack: API on `http://localhost:4000`, web on `http://localhost:5173` |
| `node scripts/watch-pipeline.mjs --until <Stage>` | Follows the pipeline's newest execution, read-only |
