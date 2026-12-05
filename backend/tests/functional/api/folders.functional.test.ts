import { randomUUID } from "node:crypto";
import { describe, inject } from "vitest";
import { apiClient } from "../../support/http";
import { foldersSuite } from "../../support/suites/foldersSuite";

const newUser = () => {
  const id = randomUUID();
  const email = `folders-${id}@writenow.test`;
  return Promise.resolve({
    client: apiClient(inject("apiUrl")),
    headers: { "x-dev-caller": `USER:${id}:${email}` },
    email,
  });
};

describe("folders on the local server", () => {
  foldersSuite(newUser);
});
