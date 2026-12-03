/* eslint.boundaries.js: kept apart from eslint.config.js so tests/unit/lint/ lints with exactly these objects. */
import { createRequire } from "node:module";

export const localRules = createRequire(import.meta.url)("../scripts/eslint/local-rules.cjs");
const BACKEND_ROUTES_ONLY = {
  regex: "(^|/)backend/(?!src/controller/web-api/[^/]+/[^/]+Routes$)",
  message: "cdk/ imports only backend route lists (docs/standards/repository-layout.md section 3).",
};
const NO_SNAPSHOTS = {
  selector: "CallExpression[callee.property.name=/^toMatch(Inline)?Snapshot$/]",
  message: "No snapshot tests (docs/standards/testing.md section 4).",
};

export const boundaries = [
  { plugins: { local: localRules } },
  {
    files: ["lib/**/*.ts", "bin/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [BACKEND_ROUTES_ONLY] }] },
  },
  {
    files: ["lib/stacks/**/*.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["aws-cdk-lib/aws-*"],
              allowTypeImports: true,
              message:
                "Stacks build resources only through lib/constructs/ (cdk/README.md section 2).",
            },
          ],
        },
      ],
    },
  },
  { files: ["tests/**/*.ts"], rules: { "no-restricted-syntax": ["error", NO_SNAPSHOTS] } },
  { rules: { "local/comment-format": "error", "no-console": "error", eqeqeq: "error" } },
];
