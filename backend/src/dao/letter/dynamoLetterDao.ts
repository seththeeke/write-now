import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { ConflictError, NotFoundError } from "../../models/errors";
import { InboxLetterSchema, LetterItemSchema, type LetterItem } from "../../models/letter";
import {
  combine,
  conditionExpression,
  decodeCursor,
  encodeCursor,
  isConditionFailure,
  updateExpression,
  type DocumentClient,
} from "../shared/dynamo";
import type { Condition } from "../shared/dynamo";
import type { Expectation, LetterDao } from "./letterDao";

export interface DynamoLetterDaoOptions {
  client: () => DocumentClient;
  letterTable: string;
}

/** `LetterDao` on DynamoDB. Updates name only the attributes they change (defects L-3, L-4). */
export function createDynamoLetterDao(options: DynamoLetterDaoOptions): LetterDao {
  const { client, letterTable } = options;
  const get = async (id: string): Promise<LetterItem | undefined> => {
    const result = await client().send(new GetCommand({ TableName: letterTable, Key: { id } }));
    return result.Item === undefined ? undefined : LetterItemSchema.parse(result.Item);
  };
  return {
    get,
    async listByAccount(accountId, { limit = 50, cursor } = {}) {
      const start = decodeCursor(cursor);
      const result = await client().send(
        new QueryCommand({
          TableName: letterTable,
          IndexName: "AccountLettersIndex",
          KeyConditionExpression: "#k = :v",
          ExpressionAttributeNames: { "#k": "accountId" },
          ExpressionAttributeValues: { ":v": accountId },
          ScanIndexForward: false,
          Limit: limit,
          ...(start === undefined ? {} : { ExclusiveStartKey: start }),
        }),
      );
      const next = encodeCursor(result.LastEvaluatedKey);
      return {
        items: (result.Items ?? []).map((item) => LetterItemSchema.parse(item)),
        ...(next === undefined ? {} : { cursor: next }),
      };
    },
    async create(letter) {
      try {
        await client().send(
          new PutCommand({
            TableName: letterTable,
            Item: letter,
            ...conditionExpression([{ notExists: "id" }]),
          }),
        );
      } catch (error: unknown) {
        if (isConditionFailure(error)) throw new ConflictError("The letter already exists.");
        throw error;
      }
    },
    async update(id, changes, expectedRevision, now) {
      const revision = expectedRevision + 1;
      const guard =
        expectedRevision === 0
          ? { absentOrEquals: "revision", value: 0 }
          : { equals: "revision", value: expectedRevision };
      try {
        await client().send(
          new UpdateCommand({
            TableName: letterTable,
            Key: { id },
            ...combine(
              updateExpression({ ...changes, revision, lastModifiedTimestamp: now }),
              conditionExpression([{ exists: "id" }, guard]),
            ),
          }),
        );
        return { revision, lastModifiedTimestamp: now };
      } catch (error: unknown) {
        if (!isConditionFailure(error)) throw error;
        const current = await get(id);
        if (current === undefined) throw new NotFoundError("Not found.");
        throw new ConflictError("The letter changed since it was loaded.", "REVISION_CONFLICT", {
          revision: current.revision,
        });
      }
    },
    async delete(id) {
      await client().send(new DeleteCommand({ TableName: letterTable, Key: { id } }));
    },
    async listByReceiver(email, { limit = 50, cursor } = {}) {
      const start = decodeCursor(cursor);
      const result = await client().send(
        new QueryCommand({
          TableName: letterTable,
          IndexName: "ReceiverEmailIndex",
          KeyConditionExpression: "#k = :v",
          ExpressionAttributeNames: { "#k": "receiverEmail" },
          ExpressionAttributeValues: { ":v": email },
          ScanIndexForward: false,
          Limit: limit,
          ...(start === undefined ? {} : { ExclusiveStartKey: start }),
        }),
      );
      const next = encodeCursor(result.LastEvaluatedKey);
      return {
        items: (result.Items ?? []).map((item) => InboxLetterSchema.parse(item)),
        ...(next === undefined ? {} : { cursor: next }),
      };
    },
    async patch(id, changes, expect?: Expectation) {
      const conditions: Condition[] = [{ exists: "id" }];
      if (expect !== undefined) {
        conditions.push(
          expect.orAbsent === true
            ? { absentOrEquals: expect.attribute, value: expect.equals }
            : { equals: expect.attribute, value: expect.equals },
        );
      }
      try {
        await client().send(
          new UpdateCommand({
            TableName: letterTable,
            Key: { id },
            ...combine(updateExpression(changes), conditionExpression(conditions)),
          }),
        );
        return true;
      } catch (error: unknown) {
        if (isConditionFailure(error)) return false;
        throw error;
      }
    },
  };
}
