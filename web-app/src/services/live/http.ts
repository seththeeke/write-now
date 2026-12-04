import type { z } from "zod";

/** A non-2xx API response, carrying the API error code when the body has one. */
export class ApiError extends Error {
  override readonly name = "ApiError";
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

function errorFrom(status: number, body: unknown): ApiError {
  const error = (body as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  const code = typeof error?.code === "string" ? error.code : "HTTP_ERROR";
  const message =
    typeof error?.message === "string" ? error.message : `Request failed with ${String(status)}.`;
  return new ApiError(status, code, message);
}

/** GETs `apiUrl + path` and parses the body with `schema`, so no unvalidated data reaches the app. */
export async function getJson<T>(
  apiUrl: string,
  path: string,
  schema: z.ZodType<T>,
  fetchFn: Fetch = (input, init) => fetch(input, init),
): Promise<T> {
  const response = await fetchFn(new URL(path, apiUrl).toString(), {
    headers: { accept: "application/json" },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw errorFrom(response.status, body);
  return schema.parse(body);
}

/** POSTs JSON to `apiUrl + path`; resolves on any 2xx, which carries no body for these routes. */
export async function postJson(
  apiUrl: string,
  path: string,
  body: unknown,
  fetchFn: Fetch = (input, init) => fetch(input, init),
): Promise<void> {
  const response = await fetchFn(new URL(path, apiUrl).toString(), {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw errorFrom(response.status, await response.json().catch(() => null));
}
