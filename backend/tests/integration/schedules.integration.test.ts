import { afterAll, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { schedulesSuite } from "../support/suites/schedulesSuite";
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

/* A schedule is created in Test and cancelled before it runs. */
describeRoute("POST /v1/letters/{id}/schedule", () => {
  if (target.scope === "stage") schedulesSuite(signIn);
  else it.skip("runs in Test only", () => undefined);
});

const coveredBySchedules = () => {
  it.skip("covered by the POST /v1/letters/{id}/schedule suite", () => undefined);
};
describeRoute("GET /v1/scheduled-shares", coveredBySchedules);
describeRoute("DELETE /v1/scheduled-shares/{letterId}", coveredBySchedules);
