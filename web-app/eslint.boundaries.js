/* eslint.boundaries.js: kept apart from eslint.config.js so tests/unit/lint/ lints with exactly these objects. */
import { createRequire } from "node:module";

export const localRules = createRequire(import.meta.url)("../scripts/eslint/local-rules.cjs");
const NO_BACKEND = {
  group: ["**/backend/**"],
  message: "Import API contracts through @api-models (web-app/README.md section 2).",
};
const NO_SERVICES = {
  group: ["**/services", "**/services/**"],
  message: "Components and pages call hooks, never services (web-app/README.md section 2).",
};
const NO_SNAPSHOTS = {
  selector: "CallExpression[callee.property.name=/^toMatch(Inline)?Snapshot$/]",
  message: "No snapshot tests (docs/standards/testing.md section 4).",
};

export const boundaries = [
  { plugins: { local: localRules } },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [NO_BACKEND] }] },
  },
  {
    files: ["src/components/**/*.{ts,tsx}", "src/pages/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [NO_BACKEND, NO_SERVICES] }] },
  },
  {
    files: ["src/components/**/*.{ts,tsx}"],
    rules: { "max-lines": ["error", { max: 200, skipBlankLines: false, skipComments: false }] },
  },
  { files: ["tests/**/*.{ts,tsx}"], rules: { "no-restricted-syntax": ["error", NO_SNAPSHOTS] } },
  { rules: { "local/comment-format": "error", "no-console": "error", eqeqeq: "error" } },
];
