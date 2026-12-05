import { z } from "zod";

/**
 * Stage values come from /config.json at runtime, merged with an optional,
 * git-ignored /config.local.json, so one build serves every stage
 * (web-app/README.md section 5). A missing or malformed config is a hard error.
 */

/**
 * How the app signs people in: the stage's Cognito pool and `web` client, or, on
 * a developer machine, the local server's `x-dev-caller` header
 * (docs/specs/04-web-app.md section 6).
 */
export const AuthConfigSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("cognito"),
    region: z.string().min(1),
    userPoolId: z.string().min(1),
    userPoolClientId: z.string().min(1),
  }),
  z.object({ mode: z.literal("dev") }),
]);
export type AuthConfig = z.infer<typeof AuthConfigSchema>;

export const StageConfigSchema = z.object({
  stage: z.enum(["LOCAL", "TEST", "PROD"]),
  apiUrl: z.url(),
  auth: AuthConfigSchema,
});
export type StageConfig = z.infer<typeof StageConfigSchema>;

export class ConfigError extends Error {
  override readonly name = "ConfigError";
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

async function readJson(fetchFn: Fetch, path: string): Promise<unknown> {
  const response = await fetchFn(path, { cache: "no-store" });
  if (!response.ok) throw new ConfigError(`${path} returned ${String(response.status)}.`);
  return response.json();
}

async function readOptionalObject(fetchFn: Fetch, path: string): Promise<Record<string, unknown>> {
  try {
    const value = await readJson(fetchFn, path);
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function loadConfig(
  fetchFn: Fetch = (input, init) => fetch(input, init),
): Promise<StageConfig> {
  let base: unknown;
  try {
    base = await readJson(fetchFn, "/config.json");
  } catch (error: unknown) {
    throw error instanceof ConfigError ? error : new ConfigError("/config.json could not be read.");
  }
  const local = await readOptionalObject(fetchFn, "/config.local.json");
  const result = StageConfigSchema.safeParse({ ...(base as object), ...local });
  if (!result.success) {
    throw new ConfigError(
      `/config.json is invalid: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}.`,
    );
  }
  return result.data;
}
