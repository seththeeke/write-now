import { randomUUID } from "node:crypto";
import { describe, inject } from "vitest";
import { apiClient } from "../../support/http";
import { schedulesSuite } from "../../support/suites/schedulesSuite";

const newUser = () => {
  const id = randomUUID();
  const email = `scheduler-${id}@writenow.test`;
  return Promise.resolve({
    client: apiClient(inject("apiUrl")),
    headers: { "x-dev-caller": `USER:${id}:${email}` },
    email,
  });
};

const run = async (letterId: string): Promise<void> => {
  await apiClient(inject("apiUrl")).request("POST", `/local/run/scheduled-share/${letterId}`);
};

describe("scheduled shares on the local server", () => {
  schedulesSuite(newUser, run);
});
