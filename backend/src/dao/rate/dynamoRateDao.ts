import { GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import {
  combine,
  conditionExpression,
  isConditionFailure,
  updateExpression,
  type DocumentClient,
} from "../shared/dynamo";
import type { RateDao } from "./rateDao";

export interface DynamoRateDaoOptions {
  client: () => DocumentClient;
  libraryTable: string;
}

/* Optimistic retries when another request counts at the same moment. */
const ATTEMPTS = 5;

/** `RateDao` over the Library table, counting with a condition on the count it read. */
export function createDynamoRateDao(options: DynamoRateDaoOptions): RateDao {
  const { client, libraryTable } = options;
  return {
    async consume(scope, subject, window, limit, expiresAt) {
      const Key = { PK: `RATE#${scope}#${subject}`, SK: window };
      for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
        const result = await client().send(new GetCommand({ TableName: libraryTable, Key }));
        const count = typeof result.Item?.["count"] === "number" ? result.Item["count"] : 0;
        if (count >= limit) return false;
        try {
          await client().send(
            new UpdateCommand({
              TableName: libraryTable,
              Key,
              ...combine(
                updateExpression({ count: count + 1, ttl: expiresAt }),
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
