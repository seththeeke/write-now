import { describe, expect, it } from "vitest";
import { createDynamoRateDao } from "../../../src/dao/rate/dynamoRateDao";
import { createInMemoryRateDao } from "../../../src/dao/rate/inMemoryRateDao";
import type { RateDao } from "../../../src/dao/rate/rateDao";
import { createRateLimiter, HOUR } from "../../../src/service/rate/rateLimiter";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const implementations: [string, () => RateDao][] = [
  ["in-memory", () => createInMemoryRateDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoRateDao({ client: () => fake, libraryTable: "library" });
    },
  ],
];

describe.each(implementations)("RateDao contract: %s", (_name, build) => {
  it("counts per scope, subject and window up to the limit", async () => {
    const dao = build();
    expect(await dao.consume("S", "a1", "w1", 2, 10)).toBe(true);
    expect(await dao.consume("S", "a1", "w1", 2, 10)).toBe(true);
    expect(await dao.consume("S", "a1", "w1", 2, 10)).toBe(false);
    expect(await dao.consume("S", "a1", "w2", 2, 10)).toBe(true);
    expect(await dao.consume("S", "a2", "w1", 2, 10)).toBe(true);
    expect(await dao.consume("T", "a1", "w1", 2, 10)).toBe(true);
  });
});

describe("DynamoRateDao", () => {
  it("stores the counter with its expiry, retries a lost race, and gives up after five tries", async () => {
    const fake = createFakeDynamo(FAKE_TABLES);
    await createDynamoRateDao({ client: () => fake, libraryTable: "library" }).consume(
      "S",
      "a",
      "w",
      5,
      99,
    );
    expect(fake.items("library")).toContainEqual({ PK: "RATE#S#a", SK: "w", count: 1, ttl: 99 });
    let updates = 0;
    const losing = {
      send: (command: { constructor: { name: string } }) => {
        if (command.constructor.name === "UpdateCommand") {
          updates += 1;
          const error = new Error("lost");
          error.name = "ConditionalCheckFailedException";
          return Promise.reject(error);
        }
        return fake.send(command as never);
      },
    };
    const dao = createDynamoRateDao({ client: () => losing as never, libraryTable: "library" });
    expect(await dao.consume("S", "b", "w", 100, 1)).toBe(false);
    expect(updates).toBe(5);
    const failing = {
      send: (command: { constructor: { name: string } }) =>
        command.constructor.name === "UpdateCommand"
          ? Promise.reject(new Error("throttled"))
          : fake.send(command as never),
    };
    await expect(
      createDynamoRateDao({ client: () => failing as never, libraryTable: "library" }).consume(
        "S",
        "c",
        "w",
        9,
        1,
      ),
    ).rejects.toThrow("throttled");
  });
});

describe("rate limiter", () => {
  it("allows the limit per fixed window and then answers RATE_LIMITED", async () => {
    let now = Date.UTC(2026, 11, 5, 10, 59);
    const limiter = createRateLimiter(createInMemoryRateDao(), () => now);
    await limiter.take("UNLOCK", "a", 1, HOUR, "Wait.");
    await expect(limiter.take("UNLOCK", "a", 1, HOUR, "Wait.")).rejects.toMatchObject({
      code: "RATE_LIMITED",
      details: { limit: 1 },
    });
    now += 2 * 60_000;
    await limiter.take("UNLOCK", "a", 1, HOUR, "Wait.");
  });
});
