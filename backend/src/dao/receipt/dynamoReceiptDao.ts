import { DeleteCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { conditionExpression, isConditionFailure, type DocumentClient } from "../shared/dynamo";
import type { ReceiptDao } from "./receiptDao";

export interface DynamoReceiptDaoOptions {
  client: () => DocumentClient;
  libraryTable: string;
}

/** `ReceiptDao` over the Library table; a receipt is written only if absent, so it records the first read. */
export function createDynamoReceiptDao(options: DynamoReceiptDaoOptions): ReceiptDao {
  const { client, libraryTable } = options;
  const receipts = async (letterId: string): Promise<{ SK: string; readAt: number }[]> => {
    const result = await client().send(
      new QueryCommand({
        TableName: libraryTable,
        KeyConditionExpression: "#k = :v",
        ExpressionAttributeNames: { "#k": "PK" },
        ExpressionAttributeValues: { ":v": `LETTER#${letterId}` },
      }),
    );
    return (result.Items ?? []) as { SK: string; readAt: number }[];
  };
  return {
    async record(letterId, accountId, readAt) {
      try {
        await client().send(
          new PutCommand({
            TableName: libraryTable,
            Item: { PK: `LETTER#${letterId}`, SK: `READ#${accountId}`, readAt },
            ...conditionExpression([{ notExists: "PK" }]),
          }),
        );
        return true;
      } catch (error: unknown) {
        if (isConditionFailure(error)) return false;
        throw error;
      }
    },
    async firstRead(letterId) {
      const times = (await receipts(letterId)).map((item) => item.readAt);
      return times.length === 0 ? undefined : Math.min(...times);
    },
    async deleteAll(letterId) {
      for (const item of await receipts(letterId)) {
        await client().send(
          new DeleteCommand({
            TableName: libraryTable,
            Key: { PK: `LETTER#${letterId}`, SK: item.SK },
          }),
        );
      }
    },
  };
}
