import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";
import { boundaries } from "../../../eslint.boundaries.js";

/* Lints fixture snippets with exactly the boundary config, so a weakened rule fails this test. */
const eslint = new ESLint({
  cwd: new URL("../../..", import.meta.url).pathname,
  overrideConfigFile: true,
  overrideConfig: [
    { files: ["**/*.ts"], languageOptions: { parser: tseslint.parser } },
    ...boundaries,
  ],
});

async function ruleIds(code: string, filePath: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((message) => message.ruleId);
}

describe("backend lint boundaries", () => {
  it("stops controllers importing DAOs or the DynamoDB client", async () => {
    expect(
      await ruleIds(
        'import { x } from "../../dao/letter/letterDao";\n',
        "src/controller/web-api/x.ts",
      ),
    ).toContain("no-restricted-imports");
    expect(
      await ruleIds(
        'import { DynamoDBClient } from "@aws-sdk/client-dynamodb";\n',
        "src/controller/x.ts",
      ),
    ).toContain("no-restricted-imports");
  });

  it("stops services importing the DynamoDB client and anything importing the local server", async () => {
    expect(
      await ruleIds('import { x } from "@aws-sdk/lib-dynamodb";\n', "src/service/letters/x.ts"),
    ).toContain("no-restricted-imports");
    expect(await ruleIds('import { x } from "../local/server";\n', "src/service/x.ts")).toContain(
      "no-restricted-imports",
    );
  });

  it("allows DAOs to use DynamoDB and services to use DAOs", async () => {
    expect(
      await ruleIds(
        'import { x } from "@aws-sdk/lib-dynamodb";\n',
        "src/dao/letter/dynamoLetterDao.ts",
      ),
    ).toEqual([]);
    expect(
      await ruleIds(
        'import { x } from "../../dao/letter/letterDao";\n',
        "src/service/letters/x.ts",
      ),
    ).toEqual([]);
  });

  it("limits API contracts to zod and each other", async () => {
    expect(
      await ruleIds('import { x } from "../../logger";\n', "src/models/api/letter.ts"),
    ).toContain("local/import-boundary");
    expect(
      await ruleIds(
        'import { z } from "zod";\nimport { y } from "./health";\n',
        "src/models/api/letter.ts",
      ),
    ).toEqual([]);
  });

  it("rejects snapshot tests, line comments and console", async () => {
    expect(await ruleIds("expect(1).toMatchSnapshot();\n", "tests/unit/x.test.ts")).toContain(
      "no-restricted-syntax",
    );
    expect(await ruleIds("// a comment\nexport const a = 1;\n", "src/x.ts")).toContain(
      "local/comment-format",
    );
    expect(await ruleIds('console.log("x");\n', "src/x.ts")).toContain("no-console");
    expect(await ruleIds("export const same = (a: number) => a == 1;\n", "src/x.ts")).toContain(
      "eqeqeq",
    );
  });
});
