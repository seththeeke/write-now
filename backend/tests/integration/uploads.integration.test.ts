import { afterAll, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { uploadsSuite } from "../support/suites/uploadsSuite";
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

/* Writes uploads and letters, so it runs in Test only; Prod has no letters bundle before the cutover. */
describeRoute("POST /v1/uploads", () => {
  if (target.scope === "stage") uploadsSuite(signIn);
  else it.skip("runs in Test only", () => undefined);
});
