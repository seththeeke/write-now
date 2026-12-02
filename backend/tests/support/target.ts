/**
 * The deployed stage an integration run targets: `API_URL`, and `INTEGRATION_SCOPE`
 * (`stage` writes test data, `readonly` does not; docs/standards/testing.md section 4).
 */
export interface IntegrationTarget {
  apiUrl: string;
  scope: "stage" | "readonly";
}

export function integrationTarget(
  env: Readonly<Record<string, string | undefined>>,
): IntegrationTarget {
  const apiUrl = env["API_URL"];
  if (apiUrl === undefined || apiUrl.length === 0) {
    throw new Error("API_URL is not set. Integration tests run against a deployed stage.");
  }
  return { apiUrl, scope: env["INTEGRATION_SCOPE"] === "stage" ? "stage" : "readonly" };
}
