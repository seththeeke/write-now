# Definition of Done

Status: Standard.

## 1. The Gates

A task that touches a package is done only when all of these have run in this session, after the last change, for every affected package, and passed:

| Gate | Node package | Mobile package |
|---|---|---|
| 1. Build | `npm run build` | `make build` |
| 2. Lint, zero warnings | `npm run lint` | `make lint` |
| 3. Unit tests with coverage, every file at 90% or more for lines, branches, functions and statements | `npm run test:coverage` | `make test` |
| 4. Functional tests | `npm run test:functional` | `make test-functional` |

Every change also passes `npm run check` at the repository root.

Run the gates in the affected packages only: `node scripts/run-packages.mjs <script> --only backend,cdk`. `npm run verify` runs every gate in every package.

## 2. Reporting

1. A gate counts only when it ran in this session after the final change. A result from an earlier run does not count.
2. When a gate cannot run (a tool is missing, a package is not created yet), the task is partial, and the report names the gate that did not run.
3. The report states each gate's result with its numbers: test counts, the lowest per-file coverage, the lint warning count.

## 3. What Never Happens

1. A threshold is lowered.
2. A file, folder or pattern is added to a coverage exclude list.
3. A lint rule is disabled, downgraded or suppressed with an `eslint-disable` comment.
4. A test is skipped, deleted or loosened to make a gate pass.
5. A guard or check script is edited to let a command through.

Each of these needs the owner's explicit approval in this session and its own commit, with the reason in the message. A coverage exclude covers only files with no runtime logic: type-only files and barrel re-exports.

## 4. Integration Tests

1. Integration tests run in the pipeline against the deployed Test stage after every deploy, and read-only against Prod.
2. Running integration tests from a developer machine against a deployed stage writes data there, so it needs the owner's confirmation first.

## 5. Done for a Leg

A leg is done when the gates pass, the spec reflects what was built (including any decision that changed), its progress appendix records the leg, and the leg is committed (`docs/standards/specs-and-legs.md`).
