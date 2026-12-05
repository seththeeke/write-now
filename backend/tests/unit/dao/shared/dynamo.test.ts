import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import {
  combine,
  conditionExpression,
  decodeCursor,
  documentClient,
  encodeCursor,
  isConditionFailure,
  queryPrefix,
  updateExpression,
} from "../../../../src/dao/shared/dynamo";

describe("dynamo helpers", () => {
  it("build SET and REMOVE expressions from a change set", () => {
    expect(updateExpression({ title: "x", body: undefined })).toEqual({
      UpdateExpression: "SET #title = :title REMOVE #body",
      ExpressionAttributeNames: { "#title": "title", "#body": "body" },
      ExpressionAttributeValues: { ":title": "x" },
    });
    expect(updateExpression({ body: undefined })).toEqual({
      UpdateExpression: "REMOVE #body",
      ExpressionAttributeNames: { "#body": "body" },
    });
  });

  it("build conditions and combine them with updates", () => {
    const condition = conditionExpression([
      { exists: "id" },
      { notExists: "PK" },
      { equals: "revision", value: 2 },
      { absentOrEquals: "revision", value: 0 },
    ]);
    expect(condition.ConditionExpression).toBe(
      "attribute_exists(#c0) AND attribute_not_exists(#c1) AND #c2 = :c2 AND (attribute_not_exists(#c3) OR #c3 = :c3)",
    );
    expect(conditionExpression([{ exists: "id" }]).ExpressionAttributeValues).toBeUndefined();
    const merged = combine(updateExpression({ a: 1 }), condition);
    expect(merged.ExpressionAttributeValues).toEqual({ ":a": 1, ":c2": 2, ":c3": 0 });
    /* A REMOVE-only update with a value-free condition sends no value map, which DynamoDB would reject empty. */
    expect(
      combine(updateExpression({ folderId: undefined }), conditionExpression([{ exists: "id" }])),
    ).toEqual({
      UpdateExpression: "REMOVE #folderId",
      ConditionExpression: "attribute_exists(#c0)",
      ExpressionAttributeNames: { "#folderId": "folderId", "#c0": "id" },
    });
  });

  it("query a prefix page by page", async () => {
    const pages = [
      { Items: [{ SK: "A#1" }], LastEvaluatedKey: { PK: "p", SK: "A#1" } },
      { Items: undefined, LastEvaluatedKey: undefined },
    ];
    const inputs: unknown[] = [];
    const client = {
      send: (command: { input: unknown }) => {
        inputs.push(command.input);
        return Promise.resolve(pages.shift());
      },
    };
    expect(await queryPrefix(client as never, "t", "p", "A#")).toEqual([{ SK: "A#1" }]);
    expect(inputs[1]).toMatchObject({ ExclusiveStartKey: { PK: "p", SK: "A#1" } });
  });

  it("recognise condition failures alone and in transactions", () => {
    const failed = new Error("x");
    failed.name = "ConditionalCheckFailedException";
    const cancelled = Object.assign(new Error("x"), {
      name: "TransactionCanceledException",
      CancellationReasons: [{ Code: "None" }, { Code: "ConditionalCheckFailed" }],
    });
    const other = Object.assign(new Error("x"), { name: "TransactionCanceledException" });
    expect(isConditionFailure(failed)).toBe(true);
    expect(isConditionFailure(cancelled)).toBe(true);
    expect(isConditionFailure(other)).toBe(false);
    expect(isConditionFailure(new Error("throttled"))).toBe(false);
    expect(isConditionFailure("text")).toBe(false);
  });

  it("round-trip cursors and ignore garbage", () => {
    expect(decodeCursor(encodeCursor({ id: "a" }))).toEqual({ id: "a" });
    expect(encodeCursor(undefined)).toBeUndefined();
    expect(decodeCursor(undefined)).toBeUndefined();
    expect(decodeCursor("not-json")).toBeUndefined();
    expect(decodeCursor(Buffer.from("7").toString("base64url"))).toBeUndefined();
  });

  it("builds one document client lazily", () => {
    const client = documentClient("us-east-1");
    expect(client).toBeInstanceOf(DynamoDBDocumentClient);
    expect(documentClient()).toBe(client);
  });
});
