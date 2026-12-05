import { GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { addExpression, type DocumentClient } from "../shared/dynamo";
import { COUNTERS, emptyCounters, type StatsDao } from "./statsDao";

export interface DynamoStatsDaoOptions {
  client: () => DocumentClient;
  libraryTable: string;
}

/** `StatsDao` over the Library table, counting with atomic `ADD`. */
export function createDynamoStatsDao(options: DynamoStatsDaoOptions): StatsDao {
  const { client, libraryTable } = options;
  const add = (day: string, counter: string) =>
    client().send(
      new UpdateCommand({
        TableName: libraryTable,
        Key: { PK: `STATS#${day}`, SK: "COUNTERS" },
        ...addExpression({ [counter]: 1 }),
      }),
    );
  return {
    async increment(day, counter) {
      await Promise.all([add(day, counter), add("TOTAL", counter)]);
    },
    async get(day) {
      const result = await client().send(
        new GetCommand({ TableName: libraryTable, Key: { PK: `STATS#${day}`, SK: "COUNTERS" } }),
      );
      const counters = emptyCounters();
      for (const name of COUNTERS) {
        const value: unknown = result.Item?.[name];
        if (typeof value === "number") counters[name] = value;
      }
      return counters;
    },
  };
}
