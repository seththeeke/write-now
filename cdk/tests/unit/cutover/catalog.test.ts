import { ScanCommand } from "@aws-sdk/client-dynamodb";
import { beforeEach, describe, expect, it } from "vitest";
import { exportCatalog, legacyEntry, newEntry } from "../../../cutover/steps/catalog";
import { fakeContext, mocks, resetMocks } from "./support";

const known = {
  id: "s1",
  key: "spring-2022/basic-pink.png",
  name: "Basic pink",
  category: "spring-2022",
  tier: "FREE",
  orientation: "PORTRAIT",
  sortOrder: 3,
};
const file = (entry: object) => `${JSON.stringify(entry, null, 2)}\n`;
const item = (id: string, key: string, tier?: string) => ({
  id: { S: id },
  stationaryKey: { S: key },
  ...(tier === undefined ? {} : { membershipTier: { S: tier } }),
});

describe("export-catalog", () => {
  beforeEach(resetMocks);

  it("passes when every live item matches the repository catalog", async () => {
    mocks.dynamodb
      .on(ScanCommand)
      .resolvesOnce({
        Items: [item("s1", "stationary/spring-2022/basic-pink.png", "FREE")],
        LastEvaluatedKey: { id: { S: "s1" } },
      })
      .resolves({});
    const context = fakeContext({ files: { "backend/data/stationery/s1.json": file(known) } });
    expect(await exportCatalog(context)).toEqual({ items: 1 });
    expect(mocks.dynamodb.commandCalls(ScanCommand)[1]?.args[0].input.ExclusiveStartKey).toEqual({
      id: { S: "s1" },
    });
  });

  it("writes missing and changed entries and stops for review", async () => {
    mocks.dynamodb.on(ScanCommand).resolves({
      Items: [item("s1", "spring-2022/basic-pink.png", "PREMIUM"), item("s2", "loose_card.PNG")],
    });
    const context = fakeContext({ files: { "backend/data/stationery/s1.json": file(known) } });
    await expect(exportCatalog(context)).rejects.toThrow(/differs in 2 files[\s\S]*s2\.json/);
    expect(JSON.parse(context.files.get("backend/data/stationery/s1.json") ?? "{}")).toMatchObject({
      tier: "PREMIUM",
      name: "Basic pink",
    });
    expect(JSON.parse(context.files.get("backend/data/stationery/s2.json") ?? "{}")).toEqual({
      id: "s2",
      key: "loose_card.PNG",
      name: "Loose card",
      category: "classics",
      tier: "FREE",
      orientation: "PORTRAIT",
      sortOrder: 0,
    });
  });

  it("reads legacy items and names new entries from their keys", () => {
    expect(legacyEntry({})).toEqual({ id: "", key: "", tier: "FREE" });
    expect(newEntry({ id: "x", key: "", tier: "FREE" }).category).toBe("classics");
    expect(newEntry({ id: "x", key: "alphabet/a-letter.png", tier: "FREE" })).toMatchObject({
      name: "A letter",
      category: "alphabet",
    });
  });
});
