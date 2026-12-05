import { describe, expect, it } from "vitest";
import { createDynamoStatsDao } from "../../../src/dao/stats/dynamoStatsDao";
import { createInMemoryStatsDao } from "../../../src/dao/stats/inMemoryStatsDao";
import { emptyCounters, type StatsDao } from "../../../src/dao/stats/statsDao";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const implementations: [string, () => StatsDao][] = [
  ["in-memory", () => createInMemoryStatsDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoStatsDao({ client: () => fake, libraryTable: "library" });
    },
  ],
];

describe.each(implementations)("StatsDao contract: %s", (_name, build) => {
  it("counts each day and in total, reading missing counters as 0", async () => {
    const dao = build();
    expect(await dao.get("2026-12-05")).toEqual(emptyCounters());
    await dao.increment("2026-12-05", "lettersCreated");
    await dao.increment("2026-12-05", "lettersCreated");
    await dao.increment("2026-12-06", "lettersShared");
    expect(await dao.get("2026-12-05")).toEqual({ ...emptyCounters(), lettersCreated: 2 });
    expect(await dao.get("TOTAL")).toEqual({
      ...emptyCounters(),
      lettersCreated: 2,
      lettersShared: 1,
    });
  });
});

describe("DynamoStatsDao", () => {
  it("adds atomically under STATS# and ignores attributes that are not numbers", async () => {
    const fake = createFakeDynamo(FAKE_TABLES);
    const dao = createDynamoStatsDao({ client: () => fake, libraryTable: "library" });
    await dao.increment("2026-12-05", "accountsCreated");
    expect(fake.items("library")).toContainEqual({
      PK: "STATS#TOTAL",
      SK: "COUNTERS",
      accountsCreated: 1,
    });
    const odd = {
      send: () => Promise.resolve({ Item: { lettersOpened: "many" } }),
    };
    expect(
      await createDynamoStatsDao({ client: () => odd as never, libraryTable: "library" }).get("x"),
    ).toEqual(emptyCounters());
  });

  it("resets the in-memory counters", async () => {
    const dao = createInMemoryStatsDao();
    await dao.increment("d", "lettersOpened");
    dao.reset();
    expect(await dao.get("TOTAL")).toEqual(emptyCounters());
  });
});
