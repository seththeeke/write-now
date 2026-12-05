import { GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { updateExpression, type DocumentClient } from "../shared/dynamo";
import type { StationeryDao } from "./stationeryDao";

/** `StationeryDao` on DynamoDB: an update names only catalog attributes, so legacy ones stay. */
export function createDynamoStationeryDao(options: {
  client: () => DocumentClient;
  stationeryTable: string;
}): StationeryDao {
  const { client, stationeryTable } = options;
  return {
    async upsert(record) {
      const { id, ...attributes } = record;
      await client().send(
        new UpdateCommand({
          TableName: stationeryTable,
          Key: { id },
          ...updateExpression(attributes),
        }),
      );
    },
    async get(id) {
      const result = await client().send(
        new GetCommand({ TableName: stationeryTable, Key: { id } }),
      );
      return result.Item;
    },
  };
}
