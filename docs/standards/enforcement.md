# Enforcement: Rules Over Judgment

Status: Standard.

The codebase sets the rules and AI works inside them. A rule a tool can check is checked by a tool. Prose rules exist only for what no tool can decide.

## 1. Principles

1. Machine checks first. Every rule that a type checker, linter, coverage gate, build step, test or script can decide is enforced by that tool, and the check fails the build.
2. Gates do not move. When a gate fails, the code changes. Changing a threshold, a lint rule, a coverage exclude, a guard or a check script needs the owner's approval in the same session and lands in its own commit with the reason in the message.
3. Scripts over procedure. A multi-step operation that repeats becomes a script in `scripts/` or a package script, and the playbook calls it. Agents run scripts; they do not re-derive the steps.
4. Rules are tested. Every custom lint rule, guard and check script has tests, so a weakened rule fails the build. Lint configuration lives in each package's `eslint.boundaries.js` and is exercised by that package's `tests/unit/lint/` tests.
5. One set of commands everywhere. The pre-commit hook, GitHub Actions and the AWS pipeline run the same `npm run` scripts. A gate that passes locally passes in CI.

## 2. Enforcement Matrix

| Rule | Enforced by | Runs in |
|---|---|---|
| Only configured top-level directories exist | `scripts/check-layout.mjs` | `npm run check` |
| Every package exposes `build`, `lint`, `test:coverage`, `test:functional` | `scripts/check-layout.mjs` | `npm run check` |
| No emojis in any text file | `scripts/check-docs.mjs` | `npm run check` |
| Declarative writing: banned phrases, no em or en dash | `scripts/check-docs.mjs` with `scripts/doc-style.json` | `npm run check` |
| Every `aws`, `cdk`, `sam` command uses the project profile, and every agent `aws` command uses `aws.agentProfile` | `scripts/guards/aws-profile-guard.py` as an agent hook; `scripts/check-aws-profile.mjs` over every npm script, shell script, git hook and Makefile | Every agent shell command; `npm run check` |
| TypeScript strict, no `any` | `tsconfig.json` flags; `@typescript-eslint/no-explicit-any` | `npm run lint` |
| Block comments only, prose at most 500 characters | `local/comment-format` in `scripts/eslint/local-rules.cjs` | `npm run lint` |
| Controller to service to DAO layering | `no-restricted-imports` by folder | `npm run lint` |
| Only `dao/` imports the DynamoDB client | `no-restricted-imports` | `npm run lint` |
| Services never import a provider implementation | `no-restricted-imports` | `npm run lint` |
| Pure modules and API contract models import only themselves and allowed packages | `local/import-boundary` | `npm run lint` |
| A module's public surface is its entry file | `local/entry-only` | `npm run lint` |
| Nothing outside `src/local/` imports the local server | `no-restricted-imports` | `npm run lint` |
| CDK stacks build resources only through project constructs | `@typescript-eslint/no-restricted-imports` on `lib/stacks/**` | `npm run lint` |
| No snapshot tests | `no-restricted-syntax` on `toMatchSnapshot` and `toMatchInlineSnapshot` | `npm run lint` |
| Web components under 200 lines | `max-lines` on `src/components/**` | `npm run lint` |
| Components and pages call hooks, never services | `no-restricted-imports` | `npm run lint` |
| Accessibility, WCAG 2.2 AA | `eslint-plugin-jsx-a11y` recommended as errors; axe checks in Playwright tests | `npm run lint`; functional and integration tests |
| Formatting | Prettier `--check`; SwiftLint for Swift | `npm run lint` |
| Unit coverage of 90% or more per file: lines, branches, functions, statements | Vitest v8 `thresholds` with `perFile: true`; `scripts/check-swift-coverage.py`; Node test runner thresholds for `scripts/` | `npm test` |
| Every API route has an integration test | `tests/unit/routeCoverage.test.ts` in `backend/` | `npm test` |
| No mock data or test credentials in a live web build | Vite `liveBundleGuard` plugin in `web-app/vite.config.ts` | `npm run build` |
| CDK security defaults | cdk-nag `AwsSolutionsChecks` in synth; every suppression carries a written reason | `npm run test:functional` in `cdk/`; pipeline synth |
| Mutating AWS commands need confirmation | Agent rule (`docs/standards/aws.md` section 4); the pipeline is the normal deploy path | Agent sessions |

## 3. Where the Checks Run

| Point | Command |
|---|---|
| Pre-commit hook (`.githooks/pre-commit`, activated by `npm run setup`) | `npm run check`, then `lint` in each package with staged changes |
| GitHub Actions (`.github/workflows/ci.yml`), every pull request and push to `main` | `npm run check`, `npm run test:scripts`, then `ci`, `lint`, `test:coverage`, `build`, `test:functional` in every package |
| AWS pipeline synth step | The same commands, then `cdk synth` with cdk-nag |
| AWS pipeline verification steps | `test:integration` against the deployed stage |
