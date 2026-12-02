# Specs and Legs

Status: Standard.

## 1. Specs

1. Every feature starts as a spec in `docs/specs/<NN>-<name>.md`, written from `docs/templates/spec.md` with `docs/playbooks/write-a-spec.md`.
2. A spec covers, in order: scope, behavior, data model, API, infrastructure, local development, testing, cost, legs, and an implementation progress appendix. A section that does not apply says so in one line.
3. Specs are declarative (`docs/standards/writing.md`).
4. Do not re-decide what a spec or the brief states. When a task conflicts with a spec, propose the spec change and wait for approval before code. When a spec is silent on a product decision, ask. Technical choices a spec leaves open come from the standards.
5. When implementation changes a decision, the spec changes in the same commit.
6. `docs/specs/README.md` lists every spec and the execution order of all legs across specs.

## 2. Legs

1. A leg is one functional commit: it builds, passes every gate, and leaves the system working. Legs land in order, and each can be reverted on its own.
2. Each leg has an id, `<PREFIX>-<n>`, where the prefix names its spec (`SK-1` in the walking skeleton, `ORD-3` in an orders spec).
3. Each spec ends with its legs table:

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `ORD-1` | What the commit adds, specific enough to review against | `backend` | The unit, functional and integration tests it adds |

4. A leg that needs infrastructure and code lands them together when one is useless without the other (a route and its construct). Otherwise they are separate legs.
5. Not every leg is pushed by itself. Every leg is committed by itself.
6. A leg's tests column names tests in all three tiers, or states why a tier does not apply to it.

## 3. Execution Phases for a New Project

| Phase | Work | Playbook |
|---|---|---|
| 0 | Brief, clarifications, configuration and spec index | `docs/playbooks/start-a-project.md` |
| 1 | Walking skeleton: every package's build setup and a health route deployed through the pipeline to Test and Prod | `docs/playbooks/walking-skeleton.md` |
| 2 | Web prototype in memory mode, shaped exactly like the API contracts | `docs/playbooks/execute-a-leg.md` |
| 3 | Authentication and authorization, end to end | Its spec |
| 4 and on | Features, one spec each | Their specs |
| Last | The mobile app on the same API, when it is in scope | Its spec |
