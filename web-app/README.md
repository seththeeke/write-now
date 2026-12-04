# web-app

Status: Package standard. Created by leg `SK-2` (`docs/playbooks/walking-skeleton.md`).

The web client: React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query and zod, with Amplify JS for Cognito sign-in once authentication exists. It works on desktop and mobile browsers from the first leg.

## 1. Layout

```
web-app/
  package.json  package-lock.json  tsconfig.json  vite.config.ts  vitest.config.ts
  eslint.config.js  eslint.boundaries.js  playwright.config.ts
  index.html
  scripts/
    fonts-sync.mjs          npm run fonts:sync: letter and brand fonts with their licenses into public/fonts/
    prerender.mjs           last build step: marketing pages into dist/<path>/index.html, the app shell into dist/app.html
  public/
    config.json             local stage config: apiUrl http://localhost:4000
    fonts/                  self-hosted letter fonts (woff2), ttf/ for the iOS app, LICENSES/, brand/
  src/
    main.tsx  App.tsx
    config.ts               loads and validates /config.json, merged with an optional /config.local.json
    routes/                 route table and one guard per access tier
    pages/                  top-level pages
    components/             reusable components, each under 200 lines
    hooks/                  data hooks on TanStack Query; components call hooks, never services
    services/
      types.ts              one interface per service
      live/                 fetch-based implementations; every response parsed with zod
      memory/               in-memory implementations backed by test-data/
      createServices.ts     picks live or memory from VITE_DATA_MODE
    models/                 re-exports of backend/src/models/api through @api-models, plus client-only models
  test-data/                small, hand-written data for memory mode
  tests/
    unit/                   mirrors src/; lint/ for lint-rule tests
    functional/             Playwright against the local stack with the ci preset; memory/ against the memory-mode dev server
    integration/            Playwright against a deployed stage
```

## 2. Rules

1. Components and pages call hooks; hooks call services; services call the API. Enforced by `no-restricted-imports`.
2. Every service has a live and a memory implementation behind one interface. `VITE_DATA_MODE` (`live` or `memory`) picks them at build time, so a live build tree-shakes the memory code away. Memory state lives on the implementation instance, never at module scope.
3. `liveBundleGuard`, a Vite plugin in `vite.config.ts`, fails any live build whose output contains `test-data/` modules or a test credential.
4. Stage values come from `/config.json` at runtime, never from build-time variables, so one build serves every stage. A missing or malformed config is a hard error on the page. `public/config.local.json` is git-ignored and overrides fields locally.
5. API contract models come from `@api-models` only; nothing imports `../backend` paths directly.
6. Accessibility follows `docs/standards/coding-conventions.md` section 7, with `eslint-plugin-jsx-a11y` recommended rules as errors and axe checks in every Playwright test.
7. Layouts are responsive from 320 pixels wide, with touch targets of at least 44 by 44 pixels.

## 3. Commands

| Command | Does |
|---|---|
| `npm run build` | `tsc -p tsconfig.json`, `vite build` with `VITE_DATA_MODE=live`, the server build of `src/prerender/entry.tsx`, then `scripts/prerender.mjs` |
| `npm run fonts:sync` | Fetches every catalog font and the brand font into `public/fonts/` |
| `npm run dev` | Vite on `http://localhost:5173`, live services against the local server |
| `npm run dev:memory` | Vite with `VITE_DATA_MODE=memory`, no backend needed |
| `npm run lint` | `eslint . --max-warnings 0 && prettier --check .` |
| `npm test` / `npm run test:coverage` | Vitest unit tier; coverage fails when any file is under 90% |
| `npm run test:functional` | Playwright against the local stack (`npm run dev -- --preset ci` at the root), started and stopped by the test config's `webServer` |
| `npm run test:integration` | Playwright against `SMOKE_BASE_URL`; `SMOKE_WRITES=stage` enables tests that write |

## 4. Setup

Dependencies: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `zod`; dev dependencies `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@playwright/test`, `@axe-core/playwright`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `globals`, `prettier`. All pinned exactly.

`vite.config.ts`:

```ts
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const apiModels = path.resolve(import.meta.dirname, "../backend/src/models/api");

/** Fails a live build that still ships memory-mode data (web-app/README.md section 2). */
export function liveBundleGuard(): Plugin {
  let live = false;
  return {
    name: "live-bundle-guard",
    apply: "build",
    configResolved(config) {
      live = config.env["VITE_DATA_MODE"] === "live";
    },
    generateBundle(_options, bundle) {
      if (!live) return;
      const leaks = Object.values(bundle).flatMap((chunk) =>
        chunk.type === "chunk" ? Object.keys(chunk.modules).filter((id) => id.includes("/test-data/")) : [],
      );
      if (leaks.length > 0) this.error(`Live bundle includes test data:\n  ${leaks.join("\n  ")}`);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), liveBundleGuard()],
  resolve: { alias: { "@api-models": apiModels }, dedupe: ["zod"] },
  server: { port: 5173, strictPort: true, fs: { allow: [import.meta.dirname, apiModels] } },
  build: { sourcemap: true },
});
```

`vitest.config.ts` merges the Vite config and sets `environment: "jsdom"`, `include: ["tests/unit/**/*.test.{ts,tsx}"]`, and coverage over `src/**/*.{ts,tsx}` with the thresholds and `perFile: true` from `backend/README.md` section 4.

`eslint.boundaries.js` holds, beside the shared `local` plugin and the snapshot ban: `no-restricted-imports` of `**/backend/**` everywhere in `src/`, of `**/services` and `**/services/**` in `src/components/**` and `src/pages/**`, and `max-lines` of 200 on `src/components/**`. A later config object replaces earlier `no-restricted-imports` options, so each block lists every pattern it needs.

## 5. Stage Config

CDK writes each stage's `config.json` (`docs/standards/aws.md` section 11). Its schema in `src/config.ts`:

| Field | Value |
|---|---|
| `stage` | `LOCAL`, `TEST` or `PROD` |
| `apiUrl` | The stage API, or `http://localhost:4000` locally |
| `region`, `userPoolId`, `userPoolClientId`, `oauthDomain` | Cognito values, once authentication exists |
| Feature fields | Added by the spec that needs them |
