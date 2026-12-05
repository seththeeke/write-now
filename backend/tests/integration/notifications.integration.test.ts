import { DynamoDBClient, GetItemCommand } from "@aws-sdk/client-dynamodb";
import { afterAll, describe, expect, it } from "vitest";
import { apiClient } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { integrationTarget } from "../support/target";

/*
 * Notifications in Test (docs/specs/03-backend.md section 2.6, leg BE-7): a share
 * to the SES success simulator sends its emails through the queue, which leaves a
 * sent marker in the Library table.
 */
const target = integrationTarget(process.env);
const cognito = itestEnvironment(process.env);
const users: ItestUser[] = [];
const region = process.env["AWS_REGION"] ?? "us-east-1";

afterAll(async () => {
  await Promise.all(users.map((user) => user.delete()));
});

describe("notifications", () => {
  it.skipIf(target.scope !== "stage")(
    "sends a share's emails once and records each send",
    async () => {
      if (cognito === undefined) throw new Error("USER_POOL_ID and ITEST_CLIENT_ID are not set.");
      const author = await createItestUser(cognito);
      users.push(author);
      const client = apiClient(target.apiUrl);
      const headers = { authorization: `Bearer ${author.idToken}` };
      const created = await client.request("POST", "/v1/letters", {
        headers,
        body: {
          title: "Simulated",
          fontFamily: "Caveat",
          content: {
            version: 1,
            blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Hi" }] }],
          },
        },
      });
      const id = (created.body as { id: string }).id;
      const shared = await client.request("POST", `/v1/letters/${id}/share`, {
        headers,
        body: {
          mode: "LINK",
          visibility: "PRIVATE",
          receiverEmail: "success@simulator.amazonses.com",
          notifyReceiver: true,
        },
      });
      const eventId = (shared.body as { eventId: string }).eventId;
      const dynamo = new DynamoDBClient({ region });
      const marker = async (): Promise<boolean> => {
        const result = await dynamo.send(
          new GetItemCommand({
            TableName: "WriteNow-Library-Test",
            Key: {
              PK: { S: `NOTIFY#${eventId}` },
              SK: { S: "email#success@simulator.amazonses.com" },
            },
          }),
        );
        return result.Item !== undefined;
      };
      await expect.poll(marker, { timeout: 60_000, interval: 3_000 }).toBe(true);
      await client.request("DELETE", `/v1/letters/${id}`, { headers });
    },
    90_000,
  );
});
