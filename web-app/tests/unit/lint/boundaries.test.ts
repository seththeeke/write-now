import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";
import { boundaries } from "../../../eslint.boundaries.js";

/* Lints fixture snippets with exactly the boundary config, so a weakened rule fails this test. */
const eslint = new ESLint({
  cwd: new URL("../../..", import.meta.url).pathname,
  overrideConfigFile: true,
  overrideConfig: [
    { files: ["**/*.{ts,tsx}"], languageOptions: { parser: tseslint.parser } },
    ...boundaries,
  ],
});

async function ruleIds(code: string, filePath: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((message) => message.ruleId);
}

describe("web-app lint boundaries", () => {
  it("stops pages and components calling services", async () => {
    const code = 'import { createServices } from "../services/createServices";\n';
    expect(await ruleIds(code, "src/pages/HomePage.tsx")).toContain("no-restricted-imports");
    expect(await ruleIds(code, "src/components/Button.tsx")).toContain("no-restricted-imports");
    expect(await ruleIds(code, "src/hooks/useThing.ts")).toEqual([]);
  });

  it("stops any source file importing backend paths", async () => {
    const code = 'import { x } from "../../backend/src/models/api/health";\n';
    expect(await ruleIds(code, "src/hooks/useThing.ts")).toContain("no-restricted-imports");
    expect(await ruleIds(code, "src/pages/HomePage.tsx")).toContain("no-restricted-imports");
  });

  it("caps components at 200 lines", async () => {
    const long = Array.from(
      { length: 201 },
      (_, index) => `export const a${String(index)} = ${String(index)};`,
    ).join("\n");
    expect(await ruleIds(long, "src/components/Long.tsx")).toContain("max-lines");
    expect(await ruleIds(long, "src/pages/LongPage.tsx")).not.toContain("max-lines");
  });

  it("rejects snapshot tests, line comments and console", async () => {
    expect(await ruleIds("expect(1).toMatchInlineSnapshot();\n", "tests/unit/x.test.ts")).toContain(
      "no-restricted-syntax",
    );
    expect(await ruleIds("// note\nexport const a = 1;\n", "src/x.ts")).toContain(
      "local/comment-format",
    );
    expect(await ruleIds('console.log("x");\n', "src/x.ts")).toContain("no-console");
  });
});
