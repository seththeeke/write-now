import { apiClient, describeRoute } from "../support/http";
import { healthSuite } from "../support/suites/healthSuite";
import { integrationTarget } from "../support/target";

const target = integrationTarget(process.env);

describeRoute("GET /v1/health", () => {
  healthSuite(() => apiClient(target.apiUrl), ["TEST", "PROD"]);
});
