import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ScheduledShareItemSchema } from "../../models/scheduledShareItem";
import type { DocumentClient } from "../shared/dynamo";
import type { ScheduledShareDao } from "./scheduledShareDao";

export interface DynamoScheduledShareDaoOptions {
  client: () => DocumentClient;
  scheduledShareTable: string;
}

/** `ScheduledShareDao` on DynamoDB. */
export function createDynamoScheduledShareDao(
  options: DynamoScheduledShareDaoOptions,
): ScheduledShareDao {
  const { client, scheduledShareTable } = options;
  return {
    async get(letterId) {
      const result = await client().send(
        new GetCommand({ TableName: scheduledShareTable, Key: { id: letterId } }),
      );
      return result.Item === undefined ? undefined : ScheduledShareItemSchema.parse(result.Item);
    },
    async put(item) {
      await client().send(new PutCommand({ TableName: scheduledShareTable, Item: item }));
    },
    async delete(letterId) {
      await client().send(
        new DeleteCommand({ TableName: scheduledShareTable, Key: { id: letterId } }),
      );
    },
    async listByAccount(accountId) {
      const result = await client().send(
        new QueryCommand({
          TableName: scheduledShareTable,
          IndexName: "AccountIdIndex",
          KeyConditionExpression: "#k = :v",
          ExpressionAttributeNames: { "#k": "accountId" },
          ExpressionAttributeValues: { ":v": accountId },
        }),
      );
      return (result.Items ?? []).map((item) => ScheduledShareItemSchema.parse(item));
    },
  };
}
