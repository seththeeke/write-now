import { afterAll, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { lettersSuite } from "../support/suites/lettersSuite";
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

/* Writes letters, so it runs in Test only; Prod has no letters bundle before the cutover. */
const writes = target.scope === "stage";

describeRoute("POST /v1/letters", () => {
  if (writes) lettersSuite(signIn);
  else it.skip("runs in Test only", () => undefined);
});

/* The lifecycle above exercises these routes on the same letters. */
const coveredByLifecycle = () => {
  it.skip("covered by the POST /v1/letters lifecycle", () => undefined);
};
describeRoute("GET /v1/letters", coveredByLifecycle);
describeRoute("GET /v1/letters/{id}", coveredByLifecycle);
describeRoute("PATCH /v1/letters/{id}", coveredByLifecycle);
describeRoute("DELETE /v1/letters/{id}", coveredByLifecycle);
