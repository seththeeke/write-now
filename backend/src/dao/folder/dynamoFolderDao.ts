import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { FolderSchema } from "../../models/api/folder";
import type { DocumentClient } from "../shared/dynamo";
import type { FolderDao } from "./folderDao";

export interface DynamoFolderDaoOptions {
  client: () => DocumentClient;
  libraryTable: string;
}

const key = (accountId: string, folderId: string) => ({
  PK: `ACCOUNT#${accountId}`,
  SK: `FOLDER#${folderId}`,
});

/** `FolderDao` over the Library table. */
export function createDynamoFolderDao(options: DynamoFolderDaoOptions): FolderDao {
  const { client, libraryTable } = options;
  const parse = (item: Record<string, unknown>) =>
    FolderSchema.parse({ ...item, id: String(item["SK"]).slice("FOLDER#".length) });
  return {
    async list(accountId) {
      const result = await client().send(
        new QueryCommand({
          TableName: libraryTable,
          KeyConditionExpression: "#k = :v AND begins_with(#s, :p)",
          ExpressionAttributeNames: { "#k": "PK", "#s": "SK" },
          ExpressionAttributeValues: { ":v": `ACCOUNT#${accountId}`, ":p": "FOLDER#" },
        }),
      );
      return (result.Items ?? []).map(parse);
    },
    async get(accountId, folderId) {
      const result = await client().send(
        new GetCommand({ TableName: libraryTable, Key: key(accountId, folderId) }),
      );
      return result.Item === undefined ? undefined : parse(result.Item);
    },
    async put(accountId, folder) {
      await client().send(
        new PutCommand({
          TableName: libraryTable,
          Item: { ...key(accountId, folder.id), name: folder.name, createdAt: folder.createdAt },
        }),
      );
    },
    async delete(accountId, folderId) {
      await client().send(
        new DeleteCommand({ TableName: libraryTable, Key: key(accountId, folderId) }),
      );
    },
  };
}
