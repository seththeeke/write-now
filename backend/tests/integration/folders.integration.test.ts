import { afterAll, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { foldersSuite } from "../support/suites/foldersSuite";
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

/* Folders write, so they run in Test only. */
describeRoute("POST /v1/folders", () => {
  if (target.scope === "stage") foldersSuite(signIn);
  else it.skip("runs in Test only", () => undefined);
});

const coveredByFolders = () => {
  it.skip("covered by the POST /v1/folders suite", () => undefined);
};
describeRoute("GET /v1/folders", coveredByFolders);
describeRoute("PATCH /v1/folders/{id}", coveredByFolders);
describeRoute("DELETE /v1/folders/{id}", coveredByFolders);
