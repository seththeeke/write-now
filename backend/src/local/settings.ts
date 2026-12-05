import { z } from "zod";

/**
 * Local server settings (docs/standards/local-development.md section 2). A preset
 * sets every capability; an explicit `APP_<CAPABILITY>` variable overrides it. An
 * invalid value stops the server with a message naming the variable.
 */

export const PresetSchema = z.enum(["local", "local-aws", "local-aws-auth", "ci"]);
export type Preset = z.infer<typeof PresetSchema>;

export const CapabilitySchemas = {
  storage: z.enum(["memory", "dynamodb-test"]),
  llm: z.enum(["claude-code", "bedrock", "fake"]),
  auth: z.enum(["mock", "cognito-test"]),
  email: z.enum(["recording", "ses"]),
  blobs: z.enum(["disk", "memory"]),
  events: z.enum(["inprocess", "sns", "recording"]),
  scheduler: z.enum(["local", "recording"]),
  idp: z.enum(["memory"]),
  ocr: z.enum(["vision", "textract", "fake"]),
} as const;

export type CapabilityName = keyof typeof CapabilitySchemas;
export type Capabilities = { [K in CapabilityName]: z.infer<(typeof CapabilitySchemas)[K]> };

export const PRESETS: Readonly<Record<Preset, Capabilities>> = {
  local: {
    storage: "memory",
    llm: "claude-code",
    auth: "mock",
    email: "recording",
    blobs: "disk",
    events: "inprocess",
    scheduler: "local",
    idp: "memory",
    ocr: "vision",
  },
  "local-aws": {
    storage: "memory",
    llm: "bedrock",
    auth: "mock",
    email: "recording",
    blobs: "disk",
    events: "inprocess",
    scheduler: "local",
    idp: "memory",
    ocr: "textract",
  },
  "local-aws-auth": {
    storage: "memory",
    llm: "bedrock",
    auth: "cognito-test",
    email: "recording",
    blobs: "disk",
    events: "inprocess",
    scheduler: "local",
    idp: "memory",
    ocr: "textract",
  },
  ci: {
    storage: "memory",
    llm: "fake",
    auth: "mock",
    email: "recording",
    blobs: "memory",
    events: "inprocess",
    scheduler: "recording",
    idp: "memory",
    ocr: "fake",
  },
};

export interface Settings {
  preset: Preset;
  port: number;
  capabilities: Capabilities;
}

export class SettingsError extends Error {
  override readonly name = "SettingsError";
}

/* Port 0 asks the operating system for a free port, which the functional tests use. */
const PortSchema = z.coerce.number().int().min(0).max(65_535);

function parseVariable<T>(schema: z.ZodType<T>, name: string, value: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new SettingsError(
      `${name}='${value}' is not valid: ${result.error.issues[0]?.message ?? "invalid"}.`,
    );
  }
  return result.data;
}

export function loadSettings(env: Readonly<Record<string, string | undefined>>): Settings {
  const preset = parseVariable(PresetSchema, "APP_PRESET", env["APP_PRESET"] ?? "local");
  const port = parseVariable(PortSchema, "APP_PORT", env["APP_PORT"] ?? "4000");
  const capabilities: Capabilities = { ...PRESETS[preset] };
  for (const name of Object.keys(CapabilitySchemas) as CapabilityName[]) {
    const variable = `APP_${name.toUpperCase()}`;
    const value = env[variable];
    if (value !== undefined) {
      Object.assign(capabilities, {
        [name]: parseVariable(CapabilitySchemas[name], variable, value),
      });
    }
  }
  return { preset, port, capabilities };
}
