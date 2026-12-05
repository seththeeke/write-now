import { describe, expect, it } from "vitest";
import { createDynamoSafetyDao } from "../../../src/dao/safety/dynamoSafetyDao";
import { createInMemorySafetyDao } from "../../../src/dao/safety/inMemorySafetyDao";
import type { SafetyDao } from "../../../src/dao/safety/safetyDao";
import type { ReportItem } from "../../../src/models/report";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const report = (reportId: string, createdAt: number): ReportItem => ({
  reportId,
  letterId: `letter-${reportId}`,
  reporterAccountId: "reader",
  authorAccountId: "author",
  reason: "SPAM",
  details: "",
  status: "OPEN",
  createdAt,
});

const implementations: [string, () => SafetyDao][] = [
  ["in-memory", () => createInMemorySafetyDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoSafetyDao({ client: () => fake, libraryTable: "library" });
    },
  ],
];

describe.each(implementations)("SafetyDao contract: %s", (_name, build) => {
  it("deletes an account's blocks and reported marks, keeping the reports", async () => {
    const dao = build();
    await dao.block("reader", "x", 1);
    await dao.block("other", "x", 1);
    await dao.fileReport(report("rep-owned", 1));
    await dao.deleteOwned("reader");
    expect(await dao.blocks("reader")).toEqual([]);
    expect(await dao.blocks("other")).toHaveLength(1);
    expect(await dao.reportedBy("reader")).toEqual(new Set());
    expect(await dao.report("rep-owned")).toBeDefined();
  });

  it("blocks, lists, checks and unblocks per blocker", async () => {
    const dao = build();
    await dao.block("reader", "author", 5);
    await dao.block("reader", "other", 6);
    await dao.block("someone", "author", 7);
    expect((await dao.blocks("reader")).sort((a, b) => a.createdAt - b.createdAt)).toEqual([
      { accountId: "author", createdAt: 5 },
      { accountId: "other", createdAt: 6 },
    ]);
    expect(await dao.isBlocked("reader", "author")).toBe(true);
    expect(await dao.isBlocked("author", "reader")).toBe(false);
    await dao.unblock("reader", "author");
    expect(await dao.isBlocked("reader", "author")).toBe(false);
  });

  it("files reports, marks the reporter's letters, lists open ones and resolves each once", async () => {
    const dao = build();
    await dao.fileReport(report("r2", 20));
    await dao.fileReport(report("r1", 10));
    expect(await dao.reportedBy("reader")).toEqual(new Set(["letter-r1", "letter-r2"]));
    expect((await dao.reportedBy("nobody")).size).toBe(0);
    expect((await dao.openReports()).map((item) => item.reportId)).toEqual(["r1", "r2"]);
    expect(await dao.resolveReport("r1", "DISMISSED", "admin", 30)).toBe(true);
    expect(await dao.resolveReport("r1", "LETTER_REMOVED", "admin", 31)).toBe(false);
    expect(await dao.resolveReport("missing", "DISMISSED", "admin", 31)).toBe(false);
    expect(await dao.report("r1")).toMatchObject({
      status: "DISMISSED",
      resolvedBy: "admin",
      resolvedAt: 30,
    });
    expect(await dao.report("missing")).toBeUndefined();
    expect((await dao.openReports()).map((item) => item.reportId)).toEqual(["r2"]);
  });
});

describe("DynamoSafetyDao", () => {
  it("rethrows failures, and reads queries without items as empty", async () => {
    const failing = { send: () => Promise.reject(new Error("throttled")) };
    await expect(
      createDynamoSafetyDao({
        client: () => failing as never,
        libraryTable: "library",
      }).resolveReport("r", "DISMISSED", "a", 1),
    ).rejects.toThrow("throttled");
    const empty = createDynamoSafetyDao({
      client: () => ({ send: () => Promise.resolve({}) }) as never,
      libraryTable: "library",
    });
    expect(await empty.blocks("a")).toEqual([]);
    expect(await empty.openReports()).toEqual([]);
  });
});
