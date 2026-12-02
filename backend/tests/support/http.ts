import { describe } from "vitest";

/**
 * Request helpers shared by the functional HTTP suite (against the local server)
 * and the integration suite (against a deployed stage), so a route is asserted the
 * same way in both (backend/README.md section 5).
 */

export interface ApiReply {
  status: number;
  headers: Headers;
  body: unknown;
}

export interface ApiClient {
  request(
    method: string,
    path: string,
    options?: { body?: unknown; headers?: Record<string, string> },
  ): Promise<ApiReply>;
}

export function apiClient(baseUrl: string): ApiClient {
  return {
    async request(method, path, options = {}) {
      const init: RequestInit = { method, headers: { ...options.headers } };
      if (options.body !== undefined) {
        init.body = JSON.stringify(options.body);
        init.headers = { "content-type": "application/json", ...options.headers };
      }
      const response = await fetch(new URL(path, baseUrl), init);
      const text = await response.text();
      return {
        status: response.status,
        headers: response.headers,
        body: text.length > 0 ? (JSON.parse(text) as unknown) : undefined,
      };
    },
  };
}

/**
 * Declares the integration tests of one route. `tests/unit/routeCoverage.test.ts`
 * reads these declarations to prove every route has an integration test.
 */
export function describeRoute(route: string, body: () => void): void {
  describe(route, body);
}
