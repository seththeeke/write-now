import { afterAll, describe, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { deletionSuite } from "../support/suites/deletionSuite";
import { meSuite } from "../support/suites/meSuite";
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

/* Writes users and accounts, so it runs in Test only; Prod has no accounts bundle before the cutover. */
const writes = target.scope === "stage";

describeRoute("GET /v1/me", () => {
  if (writes) meSuite(signIn);
  else it.skip("runs in Test only", () => undefined);
});

describeRoute("PATCH /v1/me", () => {
  describe.skip("covered by the GET /v1/me suite, which patches the same account", () => undefined);
  it.skip("runs with GET /v1/me", () => undefined);
});

/* Deletes an itest user's account and user in Test. */
describeRoute("DELETE /v1/me", () => {
  if (writes) deletionSuite(signIn);
  else it.skip("runs in Test only", () => undefined);
});
