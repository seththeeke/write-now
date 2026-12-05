import { afterAll, expect, it } from "vitest";
import { apiClient, describeRoute } from "../support/http";
import { createItestUser, itestEnvironment, type ItestUser } from "../support/itestUsers";
import { sharingSuite } from "../support/suites/sharingSuite";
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

/* Shares between two itest users write letters, so they run in Test only. */
describeRoute("POST /v1/letters/{id}/share", () => {
  if (target.scope === "stage") sharingSuite(signIn, (qrUrl) => fetch(qrUrl));
  else it.skip("runs in Test only", () => undefined);
});

const coveredBySharing = () => {
  it.skip("covered by the POST /v1/letters/{id}/share suite", () => undefined);
};
describeRoute("GET /v1/inbox", coveredBySharing);
describeRoute("POST /v1/inbox/unlock", coveredBySharing);

/* Read-only in every stage: an unknown letter is not found, and Prod has no public letters before the cutover. */
describeRoute("GET /v1/public/letters/{id}", () => {
  it("answers 404 for a letter that does not exist", async () => {
    const reply = await apiClient(target.apiUrl).request(
      "GET",
      "/v1/public/letters/no-such-letter",
    );
    expect(reply.status).toBe(404);
  });
});
