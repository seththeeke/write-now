import { describe, inject } from "vitest";
import { apiClient } from "../../support/http";
import { fontSuite, stationerySuite } from "../../support/suites/catalogSuite";

const client = () => apiClient(inject("apiUrl"));

describe("GET /v1/stationery on the local server", () => {
  stationerySuite(client);
});

describe("GET /v1/fonts on the local server", () => {
  fontSuite(client);
});
