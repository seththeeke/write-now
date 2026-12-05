import { describe, expect, it } from "vitest";
import { CatalogWriter } from "../../../lib/constructs/CatalogWriter";
import { Table } from "../../../lib/constructs/Table";
import { findings } from "../../../lib/nag";
import { template, testStack } from "../../testApp";

describe("CatalogWriter", () => {
  it("runs its backend handler as a custom resource versioned by the catalog", () => {
    const stack = testStack();
    const table = new Table(stack, "Stationery", {
      stage: "Test",
      name: "Stationery",
      partitionKey: { name: "id", type: "S" },
    });
    new CatalogWriter(stack, "Catalog", { stage: "Test", table, version: "abc123" });
    const t = template(stack);
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-StationeryCatalog-Test",
      Environment: {
        Variables: {
          STAGE: "TEST",
          NODE_OPTIONS: "--enable-source-maps",
          STATIONERY_TABLE: "WriteNow-Stationery-Test",
        },
      },
    });
    t.hasResourceProperties("AWS::CloudFormation::CustomResource", { version: "abc123" });
    expect(findings(stack)).toEqual([]);
  });
});
