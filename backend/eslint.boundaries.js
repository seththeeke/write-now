/* eslint.boundaries.js: kept apart from eslint.config.js so tests/unit/lint/ lints with exactly these objects. */
import { createRequire } from "node:module";

export const localRules = createRequire(import.meta.url)("../scripts/eslint/local-rules.cjs");
const DYNAMODB = ["@aws-sdk/client-dynamodb", "@aws-sdk/lib-dynamodb"].map((name) => ({
  name,
  message: "Only dao/ talks to DynamoDB (backend/README.md section 2).",
}));
const NO_LOCAL = {
  group: ["**/local", "**/local/**"],
  message: "Only src/local/ uses the local server.",
};
const NO_SNAPSHOTS = {
  selector: "CallExpression[callee.property.name=/^toMatch(Inline)?Snapshot$/]",
  message: "No snapshot tests (docs/standards/testing.md section 4).",
};

export const boundaries = [
  { plugins: { local: localRules } },
  {
    files: ["src/**/*.ts"],
    ignores: ["src/dao/**", "src/local/**"],
    rules: { "no-restricted-imports": ["error", { paths: DYNAMODB, patterns: [NO_LOCAL] }] },
  },
  {
    files: ["src/controller/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: DYNAMODB,
          patterns: [
            NO_LOCAL,
            { group: ["**/dao", "**/dao/**"], message: "Controllers call services, never DAOs." },
          ],
        },
      ],
    },
  },
  {
    files: ["src/models/api/**/*.ts"],
    rules: {
      "local/import-boundary": [
        "error",
        {
          directory: "src/models/api",
          allowPackages: ["zod"],
          reason: "API contracts are shared with clients.",
        },
      ],
    },
  },
  { files: ["tests/**/*.ts"], rules: { "no-restricted-syntax": ["error", NO_SNAPSHOTS] } },
  { rules: { "local/comment-format": "error", "no-console": "error", eqeqeq: "error" } },
];
