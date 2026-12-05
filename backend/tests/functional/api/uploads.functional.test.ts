import { randomUUID } from "node:crypto";
import { describe, inject } from "vitest";
import { apiClient } from "../../support/http";
import { uploadsSuite } from "../../support/suites/uploadsSuite";

const newUser = () => {
  const id = randomUUID();
  const email = `uploader-${id}@writenow.test`;
  return Promise.resolve({
    client: apiClient(inject("apiUrl")),
    headers: { "x-dev-caller": `USER:${id}:${email}` },
    email,
  });
};

describe("/v1/uploads on the local server", () => {
  uploadsSuite(newUser);
});
