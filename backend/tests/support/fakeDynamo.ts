import { INBOX_FIELDS, LIST_FIELDS } from "../../src/dao/letter/inMemoryLetterDao";
import type { DocumentClient } from "../../src/dao/shared/dynamo";

/*
 * A DynamoDB document client in memory for the DAO contract suites. It
 * understands exactly the expression grammar of src/dao/shared/dynamo.ts, so a
 * DAO that drifts from that grammar fails here before it reaches DynamoDB.
 */

type Item = Record<string, unknown>;

export interface FakeTable {
  keys: string[];
  indexes?: Record<string, { partition: string; sort?: string; projection?: readonly string[] }>;
}

class ConditionFailed extends Error {
  override name = "ConditionalCheckFailedException";
}

interface Input {
  TableName?: string;
  Key?: Item;
  Item?: Item;
  IndexName?: string;
  KeyConditionExpression?: string;
  UpdateExpression?: string;
  ConditionExpression?: string;
  ExpressionAttributeNames?: Record<string, string>;
  ExpressionAttributeValues?: Record<string, unknown>;
  ScanIndexForward?: boolean;
  Limit?: number;
  ExclusiveStartKey?: Item;
  ReturnValues?: string;
  TransactItems?: { Put?: Input; Update?: Input; Delete?: Input }[];
}

export function createFakeDynamo(
  tables: Record<string, FakeTable>,
): DocumentClient & { items(table: string): Item[] } {
  const data = new Map<string, Map<string, Item>>(
    Object.keys(tables).map((name) => [name, new Map()]),
  );
  const table = (name = ""): { def: FakeTable; rows: Map<string, Item> } => {
    const def = tables[name];
    const rows = data.get(name);
    if (def === undefined || rows === undefined) throw new Error(`Unknown table ${name}`);
    return { def, rows };
  };
  const keyOf = (def: FakeTable, item: Item): string =>
    JSON.stringify(def.keys.map((key) => item[key]));

  function check(input: Input, current: Item | undefined): void {
    const expression = input.ConditionExpression;
    if (expression === undefined) return;
    const names = input.ExpressionAttributeNames ?? {};
    const values = input.ExpressionAttributeValues ?? {};
    for (const clause of expression.split(" AND ")) {
      const value = (name: string): unknown => current?.[names[name] ?? ""];
      let ok: boolean;
      let match: RegExpExecArray | null;
      if ((match = /^attribute_exists\((#\w+)\)$/.exec(clause)) !== null)
        ok = value(match[1] ?? "") !== undefined;
      else if ((match = /^attribute_not_exists\((#\w+)\)$/.exec(clause)) !== null)
        ok = value(match[1] ?? "") === undefined;
      else if ((match = /^(#\w+) = (:\w+)$/.exec(clause)) !== null)
        ok = value(match[1] ?? "") === values[match[2] ?? ""];
      else if (
        (match = /^\(attribute_not_exists\((#\w+)\) OR (#\w+) = (:\w+)\)$/.exec(clause)) !== null
      )
        ok =
          value(match[1] ?? "") === undefined || value(match[2] ?? "") === values[match[3] ?? ""];
      else throw new Error(`Unsupported condition: ${clause}`);
      if (!ok) throw new ConditionFailed("The conditional request failed");
    }
  }

  function applyUpdate(input: Input, current: Item): Item {
    const names = input.ExpressionAttributeNames ?? {};
    const values = input.ExpressionAttributeValues ?? {};
    const next = { ...current };
    for (const part of (input.UpdateExpression ?? "").split(/ (?=SET |REMOVE |ADD )/)) {
      if (part.startsWith("ADD ")) {
        for (const pair of part.slice(4).split(", ")) {
          const [name = "", value = ""] = pair.split(" ");
          const attribute = names[name] ?? "";
          next[attribute] = Number(next[attribute] ?? 0) + Number(values[value]);
        }
        continue;
      }
      if (part.startsWith("SET ")) {
        for (const assignment of part.slice(4).split(", ")) {
          const [name = "", value = ""] = assignment.split(" = ");
          next[names[name] ?? ""] = structuredClone(values[value]);
        }
      } else if (part.startsWith("REMOVE ")) {
        for (const name of part.slice(7).split(", "))
          Reflect.deleteProperty(next, names[name] ?? "");
      } else if (part.length > 0) throw new Error(`Unsupported update: ${part}`);
    }
    return next;
  }

  function run(kind: string, input: Input): unknown {
    const { def, rows } = table(input.TableName);
    switch (kind) {
      case "GetCommand": {
        const item = rows.get(keyOf(def, input.Key ?? {}));
        return { Item: item === undefined ? undefined : structuredClone(item) };
      }
      case "PutCommand": {
        const item = input.Item ?? {};
        check(input, rows.get(keyOf(def, item)));
        rows.set(keyOf(def, item), structuredClone(item));
        return {};
      }
      case "DeleteCommand": {
        const key = keyOf(def, input.Key ?? {});
        check(input, rows.get(key));
        rows.delete(key);
        return {};
      }
      case "UpdateCommand": {
        const key = keyOf(def, input.Key ?? {});
        const current = rows.get(key);
        check(input, current);
        const next = applyUpdate(input, current ?? { ...input.Key });
        rows.set(key, next);
        return { Attributes: input.ReturnValues === "ALL_NEW" ? structuredClone(next) : undefined };
      }
      case "QueryCommand": {
        const index =
          input.IndexName === undefined
            ? { partition: def.keys[0] ?? "", sort: def.keys[1] }
            : def.indexes?.[input.IndexName];
        if (index === undefined) throw new Error(`Unknown index ${String(input.IndexName)}`);
        const partitionValue = input.ExpressionAttributeValues?.[":v"];
        /* The one sort key condition the DAOs use: `#k = :v AND begins_with(#s, :p)`. */
        const prefix = /begins_with\(#s, :p\)/.test(input.KeyConditionExpression ?? "")
          ? String(input.ExpressionAttributeValues?.[":p"])
          : undefined;
        const sort = index.sort;
        const matches = [...rows.values()]
          /* Indexes are sparse: an item without the index's sort key is not in it. */
          .filter(
            (item) =>
              item[index.partition] === partitionValue &&
              (index.sort === undefined || item[index.sort] !== undefined) &&
              (prefix === undefined || String(item[index.sort ?? ""]).startsWith(prefix)),
          )
          .sort((a, b) => {
            if (sort === undefined) return 0;
            const order = Number(a[sort]) - Number(b[sort]);
            return input.ScanIndexForward === false ? -order : order;
          });
        const startId =
          input.ExclusiveStartKey === undefined
            ? -1
            : matches.findIndex(
                (item) => keyOf(def, item) === keyOf(def, input.ExclusiveStartKey ?? {}),
              );
        const limit = input.Limit ?? matches.length;
        const page = matches.slice(startId + 1, startId + 1 + limit);
        const last = page[page.length - 1];
        const more = startId + 1 + limit < matches.length && last !== undefined;
        return {
          Items: page.map((item) => {
            const projection = "projection" in index ? index.projection : undefined;
            const copy = structuredClone(item);
            return projection === undefined
              ? copy
              : Object.fromEntries(
                  Object.entries(copy).filter(([key]) => projection.includes(key)),
                );
          }),
          LastEvaluatedKey: more
            ? Object.fromEntries(def.keys.map((key) => [key, last[key]]))
            : undefined,
        };
      }
      default:
        throw new Error(`Unsupported command ${kind}`);
    }
  }

  return {
    send: ((command: { constructor: { name: string }; input: Input }) => {
      /* DynamoDB rejects empty expression maps, so the fake does too. */
      const inputs = [
        command.input,
        ...(command.input.TransactItems ?? []).flatMap((item) => Object.values<Input>(item)),
      ];
      for (const input of inputs) {
        for (const map of [input.ExpressionAttributeValues, input.ExpressionAttributeNames]) {
          if (map !== undefined && Object.keys(map).length === 0) {
            const error = new Error("ExpressionAttributeValues must not be empty");
            error.name = "ValidationException";
            return Promise.reject(error);
          }
        }
      }
      if (command.constructor.name === "TransactWriteCommand") {
        const items = command.input.TransactItems ?? [];
        const before = new Map([...data].map(([name, rows]) => [name, new Map(rows)]));
        try {
          for (const item of items) {
            if (item.Put !== undefined) run("PutCommand", item.Put);
            if (item.Update !== undefined) run("UpdateCommand", item.Update);
            if (item.Delete !== undefined) run("DeleteCommand", item.Delete);
          }
        } catch (error: unknown) {
          for (const [name, rows] of before) data.set(name, rows);
          if (error instanceof ConditionFailed) {
            const cancelled = new Error("Transaction cancelled");
            cancelled.name = "TransactionCanceledException";
            Object.assign(cancelled, { CancellationReasons: [{ Code: "ConditionalCheckFailed" }] });
            return Promise.reject(cancelled);
          }
          return Promise.reject(error instanceof Error ? error : new Error(String(error)));
        }
        return Promise.resolve({});
      }
      try {
        return Promise.resolve(run(command.constructor.name, command.input));
      } catch (error: unknown) {
        return Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
    }) as DocumentClient["send"],
    items: (name) => [...table(name).rows.values()].map((item) => structuredClone(item)),
  };
}

/** The tables of docs/specs/02-infrastructure.md section 3.1 as the fake knows them. */
export const FAKE_TABLES: Record<string, FakeTable> = {
  accounts: {
    keys: ["id"],
    indexes: {
      EmailIndex: { partition: "email" },
      AuthReferenceIndex: { partition: "authenticationReferenceId" },
      UsernameIndex: { partition: "username" },
    },
  },
  letters: {
    keys: ["id"],
    indexes: {
      AccountLettersIndex: {
        partition: "accountId",
        sort: "lastModifiedTimestamp",
        projection: LIST_FIELDS,
      },
      ReceiverEmailIndex: {
        partition: "receiverEmail",
        sort: "sentTimestamp",
        projection: INBOX_FIELDS,
      },
    },
  },
  library: { keys: ["PK", "SK"], indexes: { GSI1: { partition: "GSI1PK", sort: "GSI1SK" } } },
  stationery: { keys: ["id"] },
};
