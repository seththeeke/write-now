# <Spec Title>

Status: Draft, <YYYY-MM-DD>.

<One paragraph: what this spec adds and why the product needs it.>

Related: `docs/brief.md` <Clarifications that bind this spec>, `docs/specs/<other>.md`.

## 1. Scope

1. <What this spec builds.>
2. Not in this spec: <what a later spec covers>.

## 2. Behavior

<The feature as a user and as the system see it, as numbered rules. Flows as numbered steps.>

## 3. Data Model

| Entity | Table | Key | Attributes | Indexes | Retention |
|---|---|---|---|---|---|
| `<Entity>` | `<ProjectName>-<Table>-<Stage>` | `PK`, `SK` patterns | <Fields with types> | <GSIs> | <TTL or kept> |

## 4. API

| Method and path | Tier | Request | Response | Errors |
|---|---|---|---|---|
| `POST /v1/<resource>` | `USER` | `models/api/<request>.ts` | `models/api/<response>.ts` | `VALIDATION_ERROR` 400, `NOT_FOUND` 404 |

Bundle: `<bundle>`. New routes append to `<bundle>Routes.ts`.

## 5. Infrastructure

| Resource | Construct | Stack | Grants |
|---|---|---|---|
| <Resource> | `<Construct>` | Stateful or App | <Exact actions and ARNs> |

## 6. Local Development

| Capability | AWS implementation | Local implementation | Fake | Setting |
|---|---|---|---|---|
| <Capability> | <Service> | <Local> | <Fake> | `APP_<CAPABILITY>` |

Local-only routes: <`/local/...` routes this spec adds, or "None">.

## 7. Testing

| Tier | Tests |
|---|---|
| Unit | <What is unit tested, per package> |
| Functional | <Flows run locally> |
| Integration | <Routes and pages checked against Test; what Prod checks read-only> |

## 8. Cost

| Item | Estimated fixed monthly cost |
|---|---|
| <Resource> | <Amount> |

## 9. Legs

| Leg | Scope | Packages | Tests |
|---|---|---|---|
| `<PREFIX>-1` | <One commit's worth> | `<package>` | <Unit, functional, integration> |

## Appendix: Implementation Progress

<Dated entries per leg: what was built, what was measured, what changed in the body.>
