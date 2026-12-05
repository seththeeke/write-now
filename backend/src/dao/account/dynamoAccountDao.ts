import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { ConflictError, NotFoundError } from "../../models/errors";
import { AccountSchema, type Account, type AccountChanges } from "../../models/account";
import {
  combine,
  conditionExpression,
  isConditionFailure,
  updateExpression,
  type DocumentClient,
} from "../shared/dynamo";
import { emailClaimKey, type AccountDao } from "./accountDao";

export interface DynamoAccountDaoOptions {
  client: () => DocumentClient;
  accountTable: string;
  libraryTable: string;
}

/** `AccountDao` on DynamoDB; reads parse every item, so legacy shapes load. */
export function createDynamoAccountDao(options: DynamoAccountDaoOptions): AccountDao {
  const { client, accountTable, libraryTable } = options;

  const queryOne = async (
    index: string,
    attribute: string,
    value: string,
  ): Promise<Account | undefined> => {
    const result = await client().send(
      new QueryCommand({
        TableName: accountTable,
        IndexName: index,
        KeyConditionExpression: "#k = :v",
        ExpressionAttributeNames: { "#k": attribute },
        ExpressionAttributeValues: { ":v": value },
        Limit: 1,
      }),
    );
    const item = result.Items?.[0];
    return item === undefined ? undefined : AccountSchema.parse(item);
  };

  return {
    async get(id) {
      const result = await client().send(new GetCommand({ TableName: accountTable, Key: { id } }));
      return result.Item === undefined ? undefined : AccountSchema.parse(result.Item);
    },
    findByAuthReference: (sub) => queryOne("AuthReferenceIndex", "authenticationReferenceId", sub),
    findByEmail: (email) => queryOne("EmailIndex", "email", email.toLowerCase()),
    async delete(account) {
      await client().send(new DeleteCommand({ TableName: accountTable, Key: { id: account.id } }));
      if (account.email === undefined) return;
      try {
        /* The claim goes only while it still names this account. */
        await client().send(
          new DeleteCommand({
            TableName: libraryTable,
            Key: emailClaimKey(account.email),
            ...conditionExpression([{ equals: "accountId", value: account.id }]),
          }),
        );
      } catch (error: unknown) {
        if (!isConditionFailure(error)) throw error;
      }
    },
    async createWithClaim(account) {
      const email = account.email ?? "";
      try {
        await client().send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Put: {
                  TableName: accountTable,
                  Item: account,
                  ...conditionExpression([{ notExists: "id" }]),
                },
              },
              {
                Put: {
                  TableName: libraryTable,
                  Item: { ...emailClaimKey(email), accountId: account.id },
                  ...conditionExpression([{ notExists: "PK" }]),
                },
              },
            ],
          }),
        );
      } catch (error: unknown) {
        if (isConditionFailure(error))
          throw new ConflictError("The email already has an account.", "EMAIL_TAKEN");
        throw error;
      }
    },
    async ensureClaim(account) {
      try {
        await client().send(
          new PutCommand({
            TableName: libraryTable,
            Item: { ...emailClaimKey(account.email ?? ""), accountId: account.id },
            ...conditionExpression([{ notExists: "PK" }]),
          }),
        );
      } catch (error: unknown) {
        if (!isConditionFailure(error)) throw error;
      }
    },
    async update(id, changes: AccountChanges, expectAuthReference) {
      const guard =
        expectAuthReference === undefined
          ? []
          : expectAuthReference === null
            ? [{ notExists: "authenticationReferenceId" }]
            : [{ equals: "authenticationReferenceId", value: expectAuthReference }];
      try {
        const result = await client().send(
          new UpdateCommand({
            TableName: accountTable,
            Key: { id },
            ...combine(
              updateExpression(changes),
              conditionExpression([{ exists: "id" }, ...guard]),
            ),
            ReturnValues: "ALL_NEW",
          }),
        );
        return AccountSchema.parse(result.Attributes);
      } catch (error: unknown) {
        if (!isConditionFailure(error)) throw error;
        if (guard.length === 0) throw new NotFoundError("No such account.");
        throw new ConflictError("The account changed during the update.", "ACCOUNT_CHANGED");
      }
    },
  };
}
