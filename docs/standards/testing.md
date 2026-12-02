# Testing

Status: Standard.

Every package has unit, functional and integration tests. Unit coverage is 90% or more for every file.

## 1. The Three Tiers

| Tier | Scope | Dependencies | Runs |
|---|---|---|---|
| Unit | One unit of work: a function, a class, a component, a construct | Every collaborator is mocked or faked. No network, no clock, no filesystem outside a temp directory | Every commit, CI, pipeline synth. Carries the coverage gate |
| Functional | Units combined end to end inside the project's own boundary: controller, service and DAO together; the web app against the local server; the full CDK app synthesized | Real project code. Only external services are replaced, by the local implementations and fakes of `docs/standards/local-development.md` | Every commit, CI, pipeline synth. No AWS account needed |
| Integration | The deployed system end to end | Real AWS services in the Test stage: real IAM, real DynamoDB, real Bedrock, real CloudFront | Pipeline, after each deploy to Test, and read-only after each deploy to Prod |

## 2. Per Package

| Package | Unit | Functional | Integration |
|---|---|---|---|
| `backend/` | Vitest in `tests/unit/`, mirroring `src/`. AWS SDK calls mocked with `aws-sdk-client-mock`; services get fake DAOs and providers through their dependencies | Vitest in `tests/functional/`: flows through real controllers, services and in-memory DAOs; and the API suite in `tests/functional/api/` against the local server started with the `ci` preset | Vitest in `tests/integration/` against `API_URL` of a deployed stage |
| `web-app/` | Vitest, React Testing Library and jsdom in `tests/unit/`, with services in memory mode | Playwright in `tests/functional/` against the local stack started with the `ci` preset, with axe checks | Playwright in `tests/integration/` against the stage's site (`SMOKE_BASE_URL`), with axe checks |
| `cdk/` | Vitest with `aws-cdk-lib/assertions` in `tests/unit/`, mirroring `lib/`, fine-grained assertions only | `tests/functional/synth.test.ts`: the whole app synthesizes for every stage with cdk-nag and reports zero unacknowledged findings | The pipeline deploy itself, followed by the other packages' integration suites |
| `mobile-app/` | Swift Testing in the Kit package (`swift test`) for models, networking, view models and formatting, with hand-written fakes | XCUITest flows in the app against the local server started with the `ci` preset | XCUITest flows against the Test stage, opt-in (`make test-integration`), with a test account |

## 3. Coverage

1. The unit tier carries the gate: 90% or more for lines, branches, functions and statements, for every file (Vitest `perFile: true`), and for every Swift Kit module (`scripts/check-swift-coverage.py`).
2. Functional and integration runs do not count toward the gate, because a broad test that touches a file is not a test of that file.
3. The integration tier has its own structural gate: every route in a route list has at least one integration test. Integration tests declare their route with `describeRoute("<METHOD> <path>", ...)`, and `tests/unit/routeCoverage.test.ts` in `backend/` fails when a route has none.
4. Coverage reports include `json-summary`, so `npm run coverage:rollup` can build `build/coverage/index.html` across packages.

## 4. Conventions

1. File names: `*.test.ts(x)` for unit, `*.functional.test.ts` for backend functional, `*.integration.test.ts` for backend integration, `*.spec.ts` for Playwright.
2. Each tier has its own Vitest config (`vitest.config.ts`, `vitest.functional.config.ts`, `vitest.integration.config.ts`), so the unit run never picks up a slower tier.
3. No snapshot tests, in CDK or UI. Assertions state the invariant they protect. A lint rule rejects `toMatchSnapshot` and `toMatchInlineSnapshot`.
4. Time and randomness are injected (`now`, a seeded generator). Tests never sleep.
5. Fixtures for external APIs are small, hand-written sets of curated edge cases (missing fields, unusual enum values, boundaries), not copies of real data.
6. Contract tests: every implementation of an interface passes that interface's shared contract suite. In-memory implementations run it in the unit tier. AWS implementations run it in the integration tier against the Test stage.
7. Integration tests that write tag their data with the run id (`itest-<build id>`) and delete it after the file's tests. `INTEGRATION_SCOPE=readonly` skips writing tests, which is how Prod verification runs.
8. AI features answer integration tests deterministically: the deployed fake answers inputs prefixed `itest ` in Test, and every other input goes to the real model (`docs/standards/ai-features.md` section 6).
9. Lint rules are tested: `tests/unit/lint/` lints small fixture snippets with each package's exact boundary config, so a weakened rule fails the build.
10. Model and prompt changes pass the offline evaluation set (`docs/standards/ai-features.md` section 5). Evaluations run on demand, never in CI.
