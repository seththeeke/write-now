import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { afterAll, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { importSuite } from "../support/suites/importSuite";
import { integrationTarget } from "../support/target";

/*
 * Photo import in Test (docs/specs/03-backend.md section 2.11 rule 4, leg BE-12):
 * an itest user made Premium imports a photo of a short letter through Textract.
 */
const target = integrationTarget(process.env);
const cognito = itestEnvironment(process.env);
const users: ItestUser[] = [];
const region = process.env["AWS_REGION"] ?? "us-east-1";
const photo = readFileSync(resolve(import.meta.dirname, "../support/fixtures/letter-photo.png"));

afterAll(async () => {
  await Promise.all(users.map((user) => user.delete()));
});

async function premium() {
  if (cognito === undefined) throw new Error("USER_POOL_ID and ITEST_CLIENT_ID are not set.");
  const user = await createItestUser(cognito);
  users.push(user);
  const client = apiClient(target.apiUrl);
  const headers = { authorization: `Bearer ${user.idToken}` };
  const me = await client.request("GET", "/v1/me", { headers });
  await new DynamoDBClient({ region }).send(
    new UpdateItemCommand({
      TableName: "WriteNow-Account-Test",
      Key: { id: { S: (me.body as { id: string }).id } },
      UpdateExpression: "SET membershipType = :p",
      ExpressionAttributeValues: { ":p": { S: "PREMIUM" } },
    }),
  );
  return { client, headers, email: user.email };
}

/* Writes a Premium user and a letter, and calls Textract, so it runs in Test only. */
describeRoute("POST /v1/letters/import", () => {
  if (target.scope === "stage")
    importSuite(premium, photo, /Dear Grandma,[\s\S]*Thank you for the scarf\./);
  else it.skip("runs in Test only", () => undefined);
});
