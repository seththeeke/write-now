import { randomUUID } from "node:crypto";
import { describe, inject } from "vitest";
import { apiClient } from "../../support/http";
import { sharingSuite } from "../../support/suites/sharingSuite";

const newUser = () => {
  const id = randomUUID();
  const email = `sharer-${id}@writenow.test`;
  return Promise.resolve({
    client: apiClient(inject("apiUrl")),
    headers: { "x-dev-caller": `USER:${id}:${email}` },
    email,
  });
};

/* Locally the API server serves QR images under the path CloudFront serves them in the stages. */
const fetchQr = (qrUrl: string) => fetch(new URL(new URL(qrUrl).pathname, inject("apiUrl")));

describe("sharing on the local server", () => {
  sharingSuite(newUser, fetchQr);
});
