import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { ReportItemSchema } from "../../models/report";
import {
  combine,
  conditionExpression,
  isConditionFailure,
  queryPrefix,
  updateExpression,
  type DocumentClient,
} from "../shared/dynamo";
import type { SafetyDao } from "./safetyDao";

export interface DynamoSafetyDaoOptions {
  client: () => DocumentClient;
  libraryTable: string;
}

const account = (id: string): string => `ACCOUNT#${id}`;

/** `SafetyDao` over the Library table. */
export function createDynamoSafetyDao(options: DynamoSafetyDaoOptions): SafetyDao {
  const { client, libraryTable } = options;
  const prefixed = async (
    accountId: string,
    prefix: string,
  ): Promise<Record<string, unknown>[]> => {
    const result = await client().send(
      new QueryCommand({
        TableName: libraryTable,
        KeyConditionExpression: "#k = :v AND begins_with(#s, :p)",
        ExpressionAttributeNames: { "#k": "PK", "#s": "SK" },
        ExpressionAttributeValues: { ":v": account(accountId), ":p": prefix },
      }),
    );
    return result.Items ?? [];
  };
  return {
    async block(blockerId, blockedId, at) {
      await client().send(
        new PutCommand({
          TableName: libraryTable,
          Item: { PK: account(blockerId), SK: `BLOCK#${blockedId}`, createdAt: at },
        }),
      );
    },
    async unblock(blockerId, blockedId) {
      await client().send(
        new DeleteCommand({
          TableName: libraryTable,
          Key: { PK: account(blockerId), SK: `BLOCK#${blockedId}` },
        }),
      );
    },
    async blocks(blockerId) {
      return (await prefixed(blockerId, "BLOCK#")).map((item) => ({
        accountId: String(item["SK"]).slice("BLOCK#".length),
        createdAt: Number(item["createdAt"]),
      }));
    },
    async isBlocked(blockerId, authorId) {
      const result = await client().send(
        new GetCommand({
          TableName: libraryTable,
          Key: { PK: account(blockerId), SK: `BLOCK#${authorId}` },
        }),
      );
      return result.Item !== undefined;
    },
    async fileReport(report) {
      await client().send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: libraryTable,
                Item: {
                  PK: `REPORT#${report.reportId}`,
                  SK: "REPORT",
                  GSI1PK: `REPORTS#${report.status}`,
                  GSI1SK: String(report.createdAt).padStart(15, "0"),
                  ...report,
                },
              },
            },
            {
              Put: {
                TableName: libraryTable,
                Item: {
                  PK: account(report.reporterAccountId),
                  SK: `REPORTED#${report.letterId}`,
                  createdAt: report.createdAt,
                },
              },
            },
          ],
        }),
      );
    },
    async deleteOwned(accountId) {
      for (const prefix of ["BLOCK#", "REPORTED#"]) {
        for (const item of await queryPrefix(client(), libraryTable, account(accountId), prefix)) {
          await client().send(
            new DeleteCommand({ TableName: libraryTable, Key: { PK: item["PK"], SK: item["SK"] } }),
          );
        }
      }
    },
    async reportedBy(accountId) {
      return new Set(
        (await prefixed(accountId, "REPORTED#")).map((item) =>
          String(item["SK"]).slice("REPORTED#".length),
        ),
      );
    },
    async report(reportId) {
      const result = await client().send(
        new GetCommand({
          TableName: libraryTable,
          Key: { PK: `REPORT#${reportId}`, SK: "REPORT" },
        }),
      );
      return result.Item === undefined ? undefined : ReportItemSchema.parse(result.Item);
    },
    async openReports() {
      const result = await client().send(
        new QueryCommand({
          TableName: libraryTable,
          IndexName: "GSI1",
          KeyConditionExpression: "#k = :v",
          ExpressionAttributeNames: { "#k": "GSI1PK" },
          ExpressionAttributeValues: { ":v": "REPORTS#OPEN" },
        }),
      );
      return (result.Items ?? []).map((item) => ReportItemSchema.parse(item));
    },
    async resolveReport(reportId, status, by, at) {
      try {
        await client().send(
          new UpdateCommand({
            TableName: libraryTable,
            Key: { PK: `REPORT#${reportId}`, SK: "REPORT" },
            ...combine(
              updateExpression({
                status,
                resolvedBy: by,
                resolvedAt: at,
                GSI1PK: `REPORTS#${status}`,
              }),
              conditionExpression([{ equals: "status", value: "OPEN" }]),
            ),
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
