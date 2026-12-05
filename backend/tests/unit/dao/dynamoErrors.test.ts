import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { describe, expect, it } from "vitest";
import { createDynamoAccountDao } from "../../../src/dao/account/dynamoAccountDao";
import { createDynamoLetterDao } from "../../../src/dao/letter/dynamoLetterDao";
import { AccountSchema } from "../../../src/models/account";
import { LetterItemSchema } from "../../../src/models/letter";

/* Failures other than a failed condition pass through every DynamoDB DAO unchanged. */
describe("DynamoDB DAOs on service errors", () => {
  const throttled = Object.assign(new Error("Throughput exceeded"), {
    name: "ThrottlingException",
  });
  const mock = mockClient(DynamoDBDocumentClient);
  const client = () => DynamoDBDocumentClient.from(new DynamoDBClient({ region: "us-east-1" }));

  it("rethrow from accounts", async () => {
    mock.reset();
    mock
      .on(TransactWriteCommand)
      .rejects(throttled)
      .on(PutCommand)
      .rejects(throttled)
      .on(UpdateCommand)
      .rejects(throttled);
    const dao = createDynamoAccountDao({ client, accountTable: "a", libraryTable: "l" });
    const account = AccountSchema.parse({
      id: "a1",
      username: "x",
      email: "x@y.z",
      createdTimestamp: 1,
    });
    await expect(dao.createWithClaim(account)).rejects.toBe(throttled);
    await expect(dao.ensureClaim(account)).rejects.toBe(throttled);
    await expect(dao.update("a1", { firstName: "x" })).rejects.toBe(throttled);
  });

  it("rethrow from letters", async () => {
    mock.reset();
    mock.on(PutCommand).rejects(throttled).on(UpdateCommand).rejects(throttled);
    const dao = createDynamoLetterDao({ client, letterTable: "d" });
    await expect(
      dao.create(
        LetterItemSchema.parse({
          id: "l",
          accountId: "a",
          createdTimestamp: 1,
          lastModifiedTimestamp: 1,
        }),
      ),
    ).rejects.toBe(throttled);
    await expect(dao.update("l", { title: "x" }, 0, 1)).rejects.toBe(throttled);
  });
});
