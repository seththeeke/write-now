import { describe, expect, it, vi } from "vitest";
import {
  deployedUserMigration,
  handler,
} from "../../../../src/controller/direct/migrateUsers/handler";

describe("migrateUsers job", () => {
  it("needs the legacy pool in its input and the stage's settings", async () => {
    await expect(handler({})).rejects.toThrow();
    vi.stubEnv("ACCOUNT_TABLE", "");
    await expect(handler({ legacyUserPoolId: "legacy" })).rejects.toThrow(
      "ACCOUNT_TABLE is not set.",
    );
    vi.unstubAllEnvs();
    const env = {
      ACCOUNT_TABLE: "a",
      LETTER_TABLE: "l",
      LIBRARY_TABLE: "lib",
      SCHEDULED_SHARE_TABLE: "s",
      USER_POOL_ID: "pool",
      EVENTS_TOPIC_ARN: "arn:aws:sns:us-east-1:000000000000:t",
    };
    expect(deployedUserMigration(env)).toHaveProperty("migrate");
  });
});
