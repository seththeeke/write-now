# Docs

Status: Index.

Everything an agent or a developer needs to work in this repository. Agent hook files (`CLAUDE.md`, `.claude/`, `.cursor/`) point here and hold no rules of their own.

## Project

| File | Holds |
|---|---|
| `brief.md` | What is being built, and the binding Clarifications appendix |
| `specs/README.md` | Every spec and the execution order of their legs |
| `specs/<NN>-<name>.md` | One spec per feature |

## Standards

How every project built from the blueprint works.

| Standard | Covers |
|---|---|
| `standards/enforcement.md` | Rules over judgment, and the matrix of what enforces each rule |
| `standards/repository-layout.md` | Top-level directories, the directory lock, shared contracts |
| `standards/definition-of-done.md` | The gates every change passes |
| `standards/testing.md` | Unit, functional and integration tiers; coverage |
| `standards/local-development.md` | Capabilities, presets, the local server, local replacements for AWS |
| `standards/coding-conventions.md` | Types, validation, structure, comments, logging |
| `standards/aws.md` | Account, profile, deploy safety, stacks, constructs, service defaults, pipeline, domain |
| `standards/ai-features.md` | Models inside the product |
| `standards/writing.md` | Declarative docs and the enforced phrases |
| `standards/specs-and-legs.md` | Spec structure, legs, project phases |
| `standards/git-workflow.md` | Commits, branches, pushing |

Each package's own standard is its `README.md`: `backend/README.md`, `web-app/README.md`, `cdk/README.md`, `mobile-app/README.md`.

## Playbooks

Step-by-step procedures. `AGENTS.md` section 3 maps requests to them.

`playbooks/start-a-project.md`, `playbooks/walking-skeleton.md`, `playbooks/write-a-spec.md`, `playbooks/execute-a-leg.md`, `playbooks/add-a-capability.md`, `playbooks/ship-and-verify.md`, `playbooks/log-backlog-item.md`, `playbooks/review-code.md`, `playbooks/review-product.md`, `playbooks/investigate-production.md`.

## Runbooks

Manual steps for the owner, with the commands an agent can run for them.

`runbooks/aws-account-setup.md`, `runbooks/github-connection.md`, `runbooks/register-domain.md`, `runbooks/apple-developer.md`, `runbooks/local-providers.md`.

## Templates

`templates/project-brief.md`, `templates/spec.md`, `templates/runbook.md`.
