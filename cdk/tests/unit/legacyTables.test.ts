import { describe, expect, it } from "vitest";
import { LEGACY_TABLES, legacyTableProps } from "../../lib/legacyTables";

describe("legacy tables", () => {
  it("keep the legacy key and streams, with Prod on the legacy names", () => {
    for (const id of ["Account", "Document", "Stationery", "ScheduledShare"] as const) {
      const test = legacyTableProps(id, "Test");
      const prod = legacyTableProps(id, "Prod");
      expect(test.partitionKey).toEqual({ name: "id", type: "S" });
      expect(test.stream).toBe("NEW_AND_OLD_IMAGES");
      expect(test.importedName).toBeUndefined();
      expect(prod.importedName).toBe(LEGACY_TABLES[id].prodName);
      expect(prod.indexes).toEqual(test.indexes);
    }
  });

  it("carry the full index set of docs/specs/02-infrastructure.md section 3.1", () => {
    const names = Object.fromEntries(
      Object.entries(LEGACY_TABLES).map(([id, table]) => [id, table.indexes.map((i) => i.name)]),
    );
    expect(names).toEqual({
      Account: ["UsernameIndex", "EmailIndex", "AuthReferenceIndex"],
      Document: ["AccountIdIndex", "AccountLettersIndex", "ReceiverEmailIndex"],
      Stationery: [],
      ScheduledShare: ["ScheduledDateIndex", "AccountIdIndex"],
    });
    const letters = LEGACY_TABLES.Document.indexes;
    expect(letters[1]?.sortKey).toEqual({ name: "lastModifiedTimestamp", type: "N" });
    expect(letters[2]?.partitionKey.name).toBe("receiverEmail");
    expect(letters[2]?.sortKey).toEqual({ name: "sentTimestamp", type: "N" });
  });
});
