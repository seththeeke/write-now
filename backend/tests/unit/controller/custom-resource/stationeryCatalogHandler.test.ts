import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createCatalogEventHandler,
  handler,
} from "../../../../src/controller/custom-resource/stationeryCatalogHandler";

describe("stationery catalog custom resource", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("writes on create and update, and nothing on delete", async () => {
    const write = vi.fn(() => Promise.resolve(105));
    const run = createCatalogEventHandler({ write, log: { info: vi.fn() } });
    expect(await run({ RequestType: "Create" })).toEqual({
      PhysicalResourceId: "stationery-catalog",
      Data: { written: 105 },
    });
    expect(await run({ RequestType: "Update", PhysicalResourceId: "p" })).toEqual({
      PhysicalResourceId: "p",
      Data: { written: 105 },
    });
    expect(await run({ RequestType: "Delete", PhysicalResourceId: "p" })).toEqual({
      PhysicalResourceId: "p",
      Data: { written: 0 },
    });
    expect(write).toHaveBeenCalledTimes(2);
    await expect(run({ RequestType: "Explode" })).rejects.toThrow();
  });

  it("needs the table name, and deletes without touching it", async () => {
    expect(() => handler({ RequestType: "Delete" })).toThrow("STATIONERY_TABLE is not set.");
    vi.stubEnv("STATIONERY_TABLE", "WriteNow-Stationery-Test");
    await expect(handler({ RequestType: "Delete", PhysicalResourceId: "p" })).resolves.toEqual({
      PhysicalResourceId: "p",
      Data: { written: 0 },
    });
    const dynamo = mockClient(DynamoDBDocumentClient);
    dynamo.on(UpdateCommand).resolves({});
    await expect(handler({ RequestType: "Create" })).resolves.toMatchObject({
      Data: { written: 105 },
    });
    expect(dynamo.commandCalls(UpdateCommand)).toHaveLength(105);
    dynamo.restore();
  });
});
