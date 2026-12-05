import { afterAll, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { safetySuite } from "../support/suites/safetySuite";
import { integrationTarget } from "../support/target";

const target = integrationTarget(process.env);
const cognito = itestEnvironment(process.env);
const users: ItestUser[] = [];

afterAll(async () => {
  await Promise.all(users.map((user) => user.delete()));
});

async function signIn() {
  if (cognito === undefined) throw new Error("USER_POOL_ID and ITEST_CLIENT_ID are not set.");
  const user = await createItestUser(cognito);
  users.push(user);
  return {
    client: apiClient(target.apiUrl),
    headers: { authorization: `Bearer ${user.idToken}` },
    email: user.email,
  };
}

/* Blocks and reports write, so they run in Test only. */
describeRoute("POST /v1/blocks", () => {
  if (target.scope === "stage") safetySuite(signIn);
  else it.skip("runs in Test only", () => undefined);
});

const coveredBySafety = () => {
  it.skip("covered by the POST /v1/blocks suite", () => undefined);
};
describeRoute("GET /v1/blocks", coveredBySafety);
describeRoute("DELETE /v1/blocks/{accountId}", coveredBySafety);
describeRoute("POST /v1/reports", coveredBySafety);
