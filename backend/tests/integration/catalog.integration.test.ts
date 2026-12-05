import { apiClient, describeRoute } from "../support/http";
import { fontSuite, stationerySuite } from "../support/suites/catalogSuite";
import { integrationTarget } from "../support/target";

/* Read-only in every stage. */
const target = integrationTarget(process.env);
const client = () => apiClient(target.apiUrl);

describeRoute("GET /v1/stationery", () => {
  stationerySuite(client);
});

describeRoute("GET /v1/fonts", () => {
  fontSuite(client);
});
