import { DeleteCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { conditionExpression, isConditionFailure, type DocumentClient } from "../shared/dynamo";
import type { NotifyDao } from "./notifyDao";

export interface DynamoNotifyDaoOptions {
  client: () => DocumentClient;
  libraryTable: string;
  now?: () => number;
}

/** `NotifyDao` over the Library table, with a condition that the marker does not exist (defect L-2). */
export function createDynamoNotifyDao(options: DynamoNotifyDaoOptions): NotifyDao {
  const { client, libraryTable } = options;
  const now = options.now ?? Date.now;
  const key = (eventId: string, channel: string, target: string) => ({
    PK: `NOTIFY#${eventId}`,
    SK: `${channel}#${target}`,
  });
  return {
    async claim(eventId, channel, target, expiresAt) {
      try {
        await client().send(
          new PutCommand({
            TableName: libraryTable,
            Item: { ...key(eventId, channel, target), sentAt: now(), ttl: expiresAt },
            ...conditionExpression([{ notExists: "PK" }]),
          }),
        );
        return true;
      } catch (error: unknown) {
        if (isConditionFailure(error)) return false;
        throw error;
      }
    },
    async release(eventId, channel, target) {
      await client().send(
        new DeleteCommand({ TableName: libraryTable, Key: key(eventId, channel, target) }),
      );
    },
  };
}
