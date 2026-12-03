import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";
import { boundaries } from "../../../eslint.boundaries.js";

/* Lints fixture snippets with exactly the boundary config, so a weakened rule fails this test. */
const eslint = new ESLint({
  cwd: new URL("../../..", import.meta.url).pathname,
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ["**/*.ts"],
      languageOptions: { parser: tseslint.parser },
      plugins: { "@typescript-eslint": tseslint.plugin },
    },
    ...boundaries,
  ],
});

async function ruleIds(code: string, filePath: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((message) => message.ruleId);
}

describe("cdk lint boundaries", () => {
  it("allows only backend route lists", async () => {
    expect(
      await ruleIds(
        'import { healthRoutes } from "../../../backend/src/controller/web-api/health/healthRoutes";\n',
        "lib/stacks/AppStack.ts",
      ),
    ).toEqual([]);
    expect(
      await ruleIds(
        'import { handler } from "../../../backend/src/controller/web-api/health/handler";\n',
        "lib/stacks/AppStack.ts",
      ),
    ).toContain("no-restricted-imports");
    expect(
      await ruleIds('import { x } from "../../backend/src/logger";\n', "lib/constructs/X.ts"),
    ).toContain("no-restricted-imports");
  });

  it("keeps raw CDK resource classes out of stacks, allowing type imports", async () => {
    expect(
      await ruleIds('import { Bucket } from "aws-cdk-lib/aws-s3";\n', "lib/stacks/AppStack.ts"),
    ).toContain("@typescript-eslint/no-restricted-imports");
    expect(
      await ruleIds(
        'import type { IBucket } from "aws-cdk-lib/aws-s3";\n',
        "lib/stacks/AppStack.ts",
      ),
    ).toEqual([]);
    expect(
      await ruleIds('import { Bucket } from "aws-cdk-lib/aws-s3";\n', "lib/constructs/X.ts"),
    ).toEqual([]);
  });

  it("rejects snapshot tests, line comments and console", async () => {
    expect(await ruleIds("expect(t).toMatchSnapshot();\n", "tests/unit/x.test.ts")).toContain(
      "no-restricted-syntax",
    );
    expect(await ruleIds("// note\nexport const a = 1;\n", "lib/x.ts")).toContain(
      "local/comment-format",
    );
    expect(await ruleIds('console.log("x");\n', "lib/x.ts")).toContain("no-console");
  });
});
