# Playbook: Review Code

Status: Playbook. Used by any agent asked to review a change. Reviews only; edits nothing.

## 1. Scope

Review the change the caller names: a pull request, a branch (`git diff origin/main...HEAD`), or uncommitted work (`git diff`). Read the spec and leg the change implements.

## 2. The Bar

1. Approve by default: a change that is correct, passes its gates and follows the standards is approved, even when written differently than the reviewer would.
2. At most three blocking comments, the most important first. Name any further problems in one line.
3. No nits. Taste in naming, formatting a linter does not enforce, and ideas are optional one-line suggestions at most.
4. On a later round, check whether the earlier blocking comments were fixed, and look for new problems only in what changed since.

## 3. Blocking

1. Gates: build, lint, `test:coverage` or `test:functional` fails in a touched package, or a touched file is under 90% coverage.
2. Correctness: a bug, an unhandled error path, a race, a broken contract with a caller, or a test that passes without testing the change.
3. Standards: a controller importing a DAO; `any` or a trust boundary without a zod parse; a module-scope client; `//` comments or comment prose over 500 characters; a named AWS resource without the stage suffix; enum values not `ALL_CAPS`; a web component over 200 lines; a capability without a local implementation and fake; a gate weakened.
4. Security and cost: a secret in code or logs, a wider IAM grant than the change needs, an unbounded scan or loop over a table, or an hourly-billed resource without a spec stating it.
5. Scope: the change does something its leg does not say, or leaves out what the leg says.
6. Docs: the spec no longer states what the code does.

## 4. Smells to Name

Blocking only when they cause a blocking problem: duplicated logic that a shared helper already holds; dead code or a leftover test or flag; swallowed errors or logs that drop the context a debugger needs; tests that mock the thing under test or assert on implementation details; a dependency added for something a few lines do.

## 5. Writing a Comment

Point at the line (`path:line`). Say what is wrong, why it matters, and what fixes it. End the review with one verdict: approve, or request changes with the blocking list.
