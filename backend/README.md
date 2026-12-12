# backend

Status: Package standard. Created by leg `SK-1` (`docs/playbooks/walking-skeleton.md`).

TypeScript Lambda code and the local server. `backend/` produces no deployable artifact itself: `cdk/` bundles each handler with esbuild through `NodejsFunction`.

## 1. Layout

```
backend/
  package.json  package-lock.json  tsconfig.json
  eslint.config.js  eslint.boundaries.js
  vitest.config.ts  vitest.functional.config.ts  vitest.integration.config.ts
  src/
    controller/
      web-api/<bundle>/      <bundle>Routes.ts (import-free route list), handler.ts (router and composition root), one controller per route
      web-api/shared/        response helpers, router, resolveCaller, requireTier
      scheduled/             EventBridge Scheduler controllers
      queue/                 SQS controllers
      sns/                   SNS subscription controllers, such as supportMail for inbound support mail
      stream/                DynamoDB Streams controllers
      cognito/               Cognito trigger controllers
      direct/                controllers a script invokes directly, such as migrateUsers at the cutover
    service/<area>/          business logic, grouped by what it does; providers injected
    dao/<entity>/            <entity>Dao.ts (interface), dynamo<Entity>Dao.ts, inMemory<Entity>Dao.ts, one folder per entity
    models/                  one type per file: zod schema plus inferred type; errors.ts
    models/api/              request and response contracts shared with clients; imports only zod
    local/                   local server, settings, presets and composition root; never bundled
    logger.ts
  data/<entity>/             data-driven records, one JSON file each
  tests/
    unit/                    mirrors src/; lint/ for lint-rule tests; routeCoverage.test.ts
    functional/              flows through real layers; api/ is the HTTP suite against the local server
    integration/             the HTTP suite against a deployed stage
    eval/                    AI evaluation sets
  .local/                    git-ignored provider binaries, models and keys
```

## 2. Rules

1. Layering: controller, then service, then DAO. A controller parses its trigger payload with zod first, then calls services; it never imports a DAO. Services call DAOs and other services. Only `dao/` imports the DynamoDB client. All enforced in `eslint.boundaries.js`.
2. Every trigger enters through a controller, whatever invokes the Lambda: API Gateway, SQS, a schedule, a stream, Step Functions or Cognito.
3. One Lambda per bundle, not per route. A bundle is a folder under `controller/web-api/` with a router `handler.ts`, an import-free route list `<bundle>Routes.ts` (method, path, minimum tier) and one controller per route. A new route on an existing bundle adds a route and a controller. A new bundle needs a spec. Bundles import only `../shared/`, never each other.
4. A route list only grows at its end. `cdk/` uses each route's position as its CloudFormation id, so a moved route would be recreated under a new id and collide with itself.
5. `handler.ts` is the deployed composition root: it reads environment variables and builds the bundle's services and providers. `src/local/providers.ts` is the local one. Services never import implementations.
6. DAOs and clients are built lazily (`docs/standards/coding-conventions.md` section 3).
7. Every DAO interface has a DynamoDB and an in-memory implementation that pass one shared contract suite (`docs/standards/testing.md` section 4).
8. API paths carry a version prefix: `/v1/...`. `GET /v1/health` is public and returns `{ "status": "OK", "stage": "<Stage>" }`; every other route requires a tier.
9. A public API for callers the project does not control is changed spec first: its OpenAPI file and examples change, then the zod models, then the routes. Changes within `/v1/` are additive only, and a parity test keeps the spec, models and route list equal.

## 3. Commands

| Command | Does |
|---|---|
| `npm run build` | `tsc --noEmit`: type check only |
| `npm run lint` | `eslint . --max-warnings 0 && prettier --check .` |
| `npm run format` | `eslint . --fix && prettier --write .` |
| `npm test` | `vitest run`: the unit tier |
| `npm run test:coverage` | `vitest run --coverage`: fails when any file is under 90% |
| `npm run test:functional` | In-process flows, then the HTTP suite against a local server it starts with the `ci` preset and stops afterwards |
| `npm run test:integration` | The HTTP suite against `API_URL`, a deployed stage |
| `npm run dev:server` | The local server on `http://localhost:4000` (`docs/standards/local-development.md`) |
| `npm run setup:<capability>` | Installs a local provider's binary or model into `.local/` |
| `npm run export:fixtures` | Writes API contract fixtures for `mobile-app/` |

## 4. Setup

Dependencies: `zod`, the `@aws-sdk/*` clients the code uses; dev dependencies `typescript`, `tsx`, `vitest`, `@vitest/coverage-v8`, `aws-sdk-client-mock`, `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `prettier`, `@types/node`. All pinned exactly.

`tsconfig.json` compiler options: `target` and `lib` `ES2023`, `module` `ESNext`, `moduleResolution` `Bundler`, `types` `["node"]`, `noEmit`, `resolveJsonModule`, `skipLibCheck`, and every strict flag in `docs/standards/coding-conventions.md` section 1.

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text", "html", "json-summary"],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90, perFile: true },
    },
  },
});
```

`eslint.config.js` combines `@eslint/js` recommended, `typescript-eslint` `strictTypeChecked`, the shared rules in `../scripts/eslint/local-rules.cjs` loaded as the `local` plugin, and the boundaries:

```js
/* eslint.boundaries.js: kept apart from eslint.config.js so tests/unit/lint/ lints with exactly these objects. */
import { createRequire } from "node:module";

export const localRules = createRequire(import.meta.url)("../scripts/eslint/local-rules.cjs");
const DYNAMODB = ["@aws-sdk/client-dynamodb", "@aws-sdk/lib-dynamodb"].map((name) => ({
  name,
  message: "Only dao/ talks to DynamoDB (backend/README.md section 2).",
}));
const NO_LOCAL = { group: ["**/local", "**/local/**"], message: "Only src/local/ uses the local server." };
const NO_SNAPSHOTS = {
  selector: "CallExpression[callee.property.name=/^toMatch(Inline)?Snapshot$/]",
  message: "No snapshot tests (docs/standards/testing.md section 4).",
};

export const boundaries = [
  { plugins: { local: localRules } },
  { files: ["src/**/*.ts"], ignores: ["src/dao/**", "src/local/**"], rules: { "no-restricted-imports": ["error", { paths: DYNAMODB, patterns: [NO_LOCAL] }] } },
  {
    files: ["src/controller/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: DYNAMODB,
        patterns: [NO_LOCAL, { group: ["**/dao", "**/dao/**"], message: "Controllers call services, never DAOs." }],
      }],
    },
  },
  {
    files: ["src/models/api/**/*.ts"],
    rules: { "local/import-boundary": ["error", { directory: "src/models/api", allowPackages: ["zod"], reason: "API contracts are shared with clients." }] },
  },
  { files: ["tests/**/*.ts"], rules: { "no-restricted-syntax": ["error", NO_SNAPSHOTS] } },
  { rules: { "local/comment-format": "error", "no-console": "error", eqeqeq: "error" } },
];
```

The rules config adds `@typescript-eslint/no-explicit-any`, `consistent-type-imports` and `explicit-module-boundary-types` as errors. `tests/unit/lint/boundaries.test.ts` lints fixture snippets with `boundaries` and asserts each rule fires and each allowed import passes.

## 5. Tests

| Tier | Location | Config |
|---|---|---|
| Unit | `tests/unit/`, mirroring `src/` | `vitest.config.ts` |
| Functional | `tests/functional/**/*.functional.test.ts` | `vitest.functional.config.ts` |
| Integration | `tests/integration/**/*.integration.test.ts`, target from `API_URL`, scope from `INTEGRATION_SCOPE` (`stage` or `readonly`) | `vitest.integration.config.ts`, 15 second test timeout |

The HTTP suite under `tests/functional/api/` and `tests/integration/` shares one set of request helpers, so a route's behavior is asserted the same way locally and against Test.
