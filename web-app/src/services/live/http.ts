import type { z } from "zod";

/** A non-2xx API response, carrying the API error code when the body has one. */
export class ApiError extends Error {
  override readonly name = "ApiError";
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
const defaultFetch: Fetch = (input, init) => fetch(input, init);

/** Headers that sign a request in: a bearer token, or the local dev header. */
export type AuthHeaders = () => Promise<Record<string, string>>;
const noAuth: AuthHeaders = () => Promise.resolve({});

function errorFrom(status: number, body: unknown): ApiError {
  const error = (
    body as { error?: { code?: unknown; message?: unknown; details?: unknown } } | null
  )?.error;
  const code = typeof error?.code === "string" ? error.code : "HTTP_ERROR";
  const message =
    typeof error?.message === "string" ? error.message : `Request failed with ${String(status)}.`;
  const details =
    typeof error?.details === "object" && error.details !== null
      ? (error.details as Record<string, unknown>)
      : {};
  return new ApiError(status, code, message, details);
}

export interface RequestOptions<T> {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Parses the response; omitted for routes answering 204. */
  schema?: z.ZodType<T>;
  auth?: AuthHeaders;
  fetchFn?: Fetch;
}

/**
 * Calls `apiUrl + path`, signed in through `auth`, and parses the body with
 * `schema`, so no unvalidated data reaches the app.
 */
export async function apiRequest<T>(
  apiUrl: string,
  path: string,
  options: RequestOptions<T> = {},
): Promise<T> {
  const { method = "GET", body, schema, auth = noAuth, fetchFn = defaultFetch } = options;
  const headers: Record<string, string> = { accept: "application/json", ...(await auth()) };
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetchFn(new URL(path, apiUrl).toString(), {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const parsed: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw errorFrom(response.status, parsed);
  return schema === undefined ? (undefined as T) : schema.parse(parsed);
}

/** GETs and parses a public route. */
export const getJson = <T>(
  apiUrl: string,
  path: string,
  schema: z.ZodType<T>,
  fetchFn?: Fetch,
): Promise<T> =>
  apiRequest(apiUrl, path, { schema, ...(fetchFn === undefined ? {} : { fetchFn }) });

/** POSTs JSON to a public route answering with no body. */
export const postJson = (
  apiUrl: string,
  path: string,
  body: unknown,
  fetchFn?: Fetch,
): Promise<void> =>
  apiRequest<undefined>(apiUrl, path, {
    method: "POST",
    body,
    ...(fetchFn === undefined ? {} : { fetchFn }),
  });
