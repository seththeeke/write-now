# Playbook: Add a Capability

Status: Playbook. Implements `docs/standards/local-development.md` for a new external dependency: a store, a model, a speech or email service, a third-party API.

## Steps

1. Name the capability and define its interface in `backend/src/service/<area>/<capability>.ts`. The interface includes `status(): Promise<{ available: boolean; detail: string }>`.
2. Write the implementations, each in its own file beside the interface:

   | Implementation | Purpose |
   |---|---|
   | AWS | Deployed stages, and the `local-aws` presets |
   | Local | The `local` preset; runs on a developer machine without AWS |
   | Fake or recording | Unit tests and the `ci` preset; deterministic; records what it was asked to do |

3. Write one contract suite, `tests/unit/service/<area>/<capability>.contract.ts`, and run it against the local and fake implementations in the unit tier and against the AWS implementation in the integration tier.
4. Add the setting `APP_<CAPABILITY>` to `backend/src/local/settings.ts` (zod enum) with a value in every preset, and add its row to the tables in `docs/standards/local-development.md` sections 2 and 6 when it is reusable across projects, or to the spec otherwise.
5. Build it in both composition roots: the bundle's `handler.ts` (the AWS implementation, from environment variables) and `src/local/providers.ts` (from the setting).
6. Report it in `GET /local/status`. When the local implementation is not set up, the server falls back to the fake and says so.
7. When the local implementation needs a binary, model or key, add `npm run setup:<capability>` in `backend/` that installs into `backend/.local/`, and document it in `docs/runbooks/local-providers.md`.
8. When it has a recording implementation, expose what it captured at `GET /local/recorded/<capability>`.
9. Grant the Lambda exactly the AWS actions and ARNs the AWS implementation calls, in the construct that wires it.
10. Add the service's import path to the `no-restricted-imports` rule that stops services importing implementations.
