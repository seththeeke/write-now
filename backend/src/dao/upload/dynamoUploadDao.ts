import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { UploadItemSchema, type UploadItem } from "../../models/upload";
import {
  combine,
  conditionExpression,
  isConditionFailure,
  updateExpression,
  type DocumentClient,
} from "../shared/dynamo";
import type { UploadDao } from "./uploadDao";

export interface DynamoUploadDaoOptions {
  client: () => DocumentClient;
  libraryTable: string;
}

/* Optimistic retries of the daily counter before the request fails. */
const RESERVE_ATTEMPTS = 5;

const uploadKey = (accountId: string, uploadId: string) => ({
  PK: `ACCOUNT#${accountId}`,
  SK: `UPLOAD#${uploadId}`,
});
const dayKey = (accountId: string, day: string) => ({
  PK: `ACCOUNT#${accountId}`,
  SK: `UPLOADDAY#${day}`,
});

/** `UploadDao` over the Library table. */
export function createDynamoUploadDao(options: DynamoUploadDaoOptions): UploadDao {
  const { client, libraryTable } = options;
  return {
    async get(accountId, uploadId) {
      const result = await client().send(
        new GetCommand({ TableName: libraryTable, Key: uploadKey(accountId, uploadId) }),
      );
      return result.Item === undefined ? undefined : UploadItemSchema.parse(result.Item);
    },
    async create(upload: UploadItem) {
      await client().send(
        new PutCommand({
          TableName: libraryTable,
          Item: { ...uploadKey(upload.accountId, upload.uploadId), ...upload },
        }),
      );
    },
    async markReady(accountId, uploadId, letterId) {
      const current = await this.get(accountId, uploadId);
      if (current === undefined) return;
      await client().send(
        new UpdateCommand({
          TableName: libraryTable,
          Key: uploadKey(accountId, uploadId),
          ...combine(
            updateExpression({ status: "READY", letterId: current.letterId ?? letterId }),
            conditionExpression([{ exists: "PK" }]),
          ),
        }),
      );
    },
    async delete(accountId, uploadId) {
      await client().send(
        new DeleteCommand({ TableName: libraryTable, Key: uploadKey(accountId, uploadId) }),
      );
    },
    async reserve(accountId, day, limit) {
      for (let attempt = 0; attempt < RESERVE_ATTEMPTS; attempt += 1) {
        const result = await client().send(
          new GetCommand({ TableName: libraryTable, Key: dayKey(accountId, day) }),
        );
        const count = typeof result.Item?.["count"] === "number" ? result.Item["count"] : 0;
        if (count >= limit) return false;
        try {
          await client().send(
            new UpdateCommand({
              TableName: libraryTable,
              Key: dayKey(accountId, day),
              ...combine(
                updateExpression({ count: count + 1 }),
                conditionExpression([
                  count === 0 ? { notExists: "count" } : { equals: "count", value: count },
                ]),
              ),
            }),
          );
          return true;
        } catch (error: unknown) {
          if (!isConditionFailure(error)) throw error;
        }
      }
      return false;
    },
  };
}
