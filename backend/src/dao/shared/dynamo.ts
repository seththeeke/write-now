import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";

/**
 * DynamoDB plumbing shared by the DynamoDB DAOs: a lazily built document client,
 * and update and condition expressions in the one small grammar every DAO uses.
 */

/** What a DAO needs from the document client, so tests can pass a mocked one. */
export type DocumentClient = Pick<DynamoDBDocumentClient, "send">;

let shared: DocumentClient | undefined;

/** The process's document client, built on first use (docs/standards/coding-conventions.md section 3). */
export function documentClient(region = process.env["AWS_REGION"] ?? "us-east-1"): DocumentClient {
  shared ??= DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  return shared;
}

export interface Expression {
  UpdateExpression?: string;
  ConditionExpression?: string;
  ExpressionAttributeNames: Record<string, string>;
  ExpressionAttributeValues?: Record<string, unknown>;
}

/**
 * `SET #a = :a, ... REMOVE #b, ...` for a change set: a defined value is set, an
 * `undefined` one is removed, and attributes not named are left alone
 * (defects L-3 and L-4).
 */
export function updateExpression(changes: Readonly<Record<string, unknown>>): Expression {
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const sets: string[] = [];
  const removes: string[] = [];
  for (const [attribute, value] of Object.entries(changes)) {
    names[`#${attribute}`] = attribute;
    if (value === undefined) removes.push(`#${attribute}`);
    else {
      values[`:${attribute}`] = value;
      sets.push(`#${attribute} = :${attribute}`);
    }
  }
  const parts = [
    sets.length > 0 ? `SET ${sets.join(", ")}` : "",
    removes.length > 0 ? `REMOVE ${removes.join(", ")}` : "",
  ].filter((part) => part.length > 0);
  return {
    UpdateExpression: parts.join(" "),
    ExpressionAttributeNames: names,
    ...(sets.length > 0 ? { ExpressionAttributeValues: values } : {}),
  };
}

/** `ADD #a :a, ...`: atomic increments, so concurrent counts never lose one another (section 2.10 rule 4). */
export function addExpression(increments: Readonly<Record<string, number>>): Expression {
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const adds = Object.entries(increments).map(([attribute, amount]) => {
    names[`#${attribute}`] = attribute;
    values[`:${attribute}`] = amount;
    return `#${attribute} :${attribute}`;
  });
  return {
    UpdateExpression: `ADD ${adds.join(", ")}`,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  };
}

export type Condition =
  | { exists: string }
  | { notExists: string }
  | { equals: string; value: unknown }
  /** The attribute is absent or equals the value: legacy items lack new attributes. */
  | { absentOrEquals: string; value: unknown };

/** Joins conditions with AND into the expression grammar the DAOs share. */
export function conditionExpression(conditions: readonly Condition[]): Expression {
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  const clauses = conditions.map((condition, index) => {
    if ("exists" in condition) {
      names[`#c${String(index)}`] = condition.exists;
      return `attribute_exists(#c${String(index)})`;
    }
    if ("notExists" in condition) {
      names[`#c${String(index)}`] = condition.notExists;
      return `attribute_not_exists(#c${String(index)})`;
    }
    const name = "equals" in condition ? condition.equals : condition.absentOrEquals;
    names[`#c${String(index)}`] = name;
    values[`:c${String(index)}`] = condition.value;
    return "equals" in condition
      ? `#c${String(index)} = :c${String(index)}`
      : `(attribute_not_exists(#c${String(index)}) OR #c${String(index)} = :c${String(index)})`;
  });
  return {
    ConditionExpression: clauses.join(" AND "),
    ExpressionAttributeNames: names,
    ...(Object.keys(values).length > 0 ? { ExpressionAttributeValues: values } : {}),
  };
}

/** Merges an update and a condition into one command's expression fields. */
export function combine(update: Expression, condition: Expression): Expression {
  const values = { ...update.ExpressionAttributeValues, ...condition.ExpressionAttributeValues };
  return {
    ...(update.UpdateExpression === undefined ? {} : { UpdateExpression: update.UpdateExpression }),
    ...(condition.ConditionExpression === undefined
      ? {}
      : { ConditionExpression: condition.ConditionExpression }),
    ExpressionAttributeNames: {
      ...update.ExpressionAttributeNames,
      ...condition.ExpressionAttributeNames,
    },
    /* DynamoDB rejects an empty map, as a REMOVE-only update without a valued condition has. */
    ...(Object.keys(values).length === 0 ? {} : { ExpressionAttributeValues: values }),
  };
}

/** Whether an error is a failed condition, alone or inside a cancelled transaction. */
export function isConditionFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "ConditionalCheckFailedException") return true;
  if (error.name !== "TransactionCanceledException") return false;
  const reasons =
    (error as { CancellationReasons?: { Code?: string }[] }).CancellationReasons ?? [];
  return reasons.some((reason) => reason.Code === "ConditionalCheckFailed");
}

/** An opaque pagination cursor from a DynamoDB key, and back. */
export const encodeCursor = (key: Record<string, unknown> | undefined): string | undefined =>
  key === undefined ? undefined : Buffer.from(JSON.stringify(key)).toString("base64url");

export function decodeCursor(cursor: string | undefined): Record<string, unknown> | undefined {
  if (cursor === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    return typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

/** Every item of a partition whose sort key starts with `prefix`, page by page. */
export async function queryPrefix(
  client: DocumentClient,
  table: string,
  partition: string,
  prefix: string,
): Promise<Record<string, unknown>[]> {
  const items: Record<string, unknown>[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const page = await client.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: "#k = :v AND begins_with(#s, :p)",
        ExpressionAttributeNames: { "#k": "PK", "#s": "SK" },
        ExpressionAttributeValues: { ":v": partition, ":p": prefix },
        ...(start === undefined ? {} : { ExclusiveStartKey: start }),
      }),
    );
    items.push(...(page.Items ?? []));
    start = page.LastEvaluatedKey;
  } while (start !== undefined);
  return items;
}
