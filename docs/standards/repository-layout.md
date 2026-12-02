# Repository Layout

Status: Standard.

## 1. Top Level

```
<project>/
  AGENTS.md                 binding rules for every AI agent
  CLAUDE.md                 Claude Code entry: imports AGENTS.md
  README.md                 human quickstart
  blueprint.config.json     project name, AWS profile and region, domain, packages
  package.json              root scripts only, no dependencies
  .claude/  .cursor/        agent hooks, skills and rules; thin pointers to docs/
  .github/workflows/ci.yml  pull request and main branch checks
  .githooks/pre-commit      repo checks and lint of changed packages
  docs/
    brief.md                the product brief (written by start-a-project)
    specs/                  one spec per feature, plus the execution order
    standards/              how every project built from the blueprint works
    playbooks/              step-by-step procedures agents follow
    runbooks/               manual steps for the owner
    templates/              starting points for briefs, specs and runbooks
  scripts/                  deterministic repo scripts, guards, shared lint rules, and their tests
  backend/                  npm package: Lambda code and the local server
  web-app/                  npm package: the web app
  mobile-app/               Xcode project: the native iOS app
  cdk/                      npm package: all AWS infrastructure
```

## 2. Rules

1. Directory lock. Code goes only into the packages listed in `blueprint.config.json` `packages`, following that package's `README.md`. `scripts/check-layout.mjs` fails on any other top-level directory and on a configured package whose directory is missing.
2. A package directory holds no code until its `README.md` defines its layout, conventions and commands. The README is that package's standard.
3. Adding a package: a spec states why, the package is added to `packages` in `blueprint.config.json`, and its directory starts with a `README.md`. All three land in one commit before any code.
4. Removing a package: `npm run configure -- --remove-package <name>`, then `git rm -r <name>`. Remove the package's rows from the standards that name it in the same commit.
5. Each npm package is independent: its own `package.json` and lockfile, no npm workspaces. The pipeline and CI install one package at a time, and a dependency problem in one package never blocks another.
6. Every Node package defines the scripts `build`, `lint`, `test`, `test:coverage`, `test:functional` and `test:integration`. The mobile package defines the make targets `generate`, `build`, `lint`, `test`, `test-functional` and `test-integration`. `scripts/check-layout.mjs` enforces the definition-of-done subset.
7. Tests mirror the source tree: `tests/unit/` mirrors `src/` (or `lib/` in `cdk/`).
8. Package directories are kebab case. Generated output (`coverage/`, `dist/`, `build/`, `cdk.out/`, `.local/`, the generated Xcode project) is git-ignored.

## 3. Shared Contracts

1. API request and response models are defined once, in `backend/src/models/api/`, as zod schemas with their inferred types. Files there import only `zod`, enforced by `local/import-boundary`.
2. `web-app/` imports them through the path alias `@api-models`, configured in its `tsconfig.json` and `vite.config.ts`.
3. `mobile-app/` decodes JSON fixtures that `backend/` writes from its contract tests (`npm run export:fixtures` in `backend/`), so the Swift models fail a test when the API shape changes.
4. `cdk/` imports only the import-free route list files `backend/src/controller/web-api/<bundle>/<bundle>Routes.ts`, to build API routes and their authorization from one definition. This is the one sanctioned import from `cdk/` into `backend/`.
5. Data-driven entities (seed records, personas, catalog entries) live as one JSON file per record under `backend/data/<entity>/`, validated by a zod schema in a unit test. CDK reads them at synth time when infrastructure depends on them, and a custom resource writes them on deploy.
