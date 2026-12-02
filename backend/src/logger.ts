/**
 * Structured JSON logging (docs/standards/coding-conventions.md section 5). Every
 * line is one JSON object; email addresses are redacted to their first character
 * and domain before anything is written.
 */

export type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";
export type LogFields = Record<string, unknown>;

export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}

const LEVELS: Record<LogLevel, number> = { DEBUG: 10, INFO: 20, WARN: 30, ERROR: 40 };
const EMAIL = /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;

/** Replaces every email address in strings, arrays and plain objects with `a***@domain`. */
export function redact(value: unknown): unknown {
  if (typeof value === "string") return value.replace(EMAIL, "$1***@$2");
  if (Array.isArray(value)) return value.map(redact);
  if (value instanceof Error) return { name: value.name, message: redact(value.message) };
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, redact(entry)]));
  }
  return value;
}

export function parseLevel(value: string | undefined): LogLevel {
  return value !== undefined && value in LEVELS ? (value as LogLevel) : "INFO";
}

export interface LoggerOptions {
  level: LogLevel;
  write: (line: string) => void;
  now: () => Date;
  base?: LogFields;
}

export function createLogger(options: LoggerOptions): Logger {
  const base = options.base ?? {};
  const emit = (level: LogLevel, message: string, fields: LogFields | undefined): void => {
    if (LEVELS[level] < LEVELS[options.level]) return;
    const entry = { level, time: options.now().toISOString(), message, ...base, ...fields };
    options.write(`${JSON.stringify(redact(entry))}\n`);
  };
  return {
    debug: (message, fields) => {
      emit("DEBUG", message, fields);
    },
    info: (message, fields) => {
      emit("INFO", message, fields);
    },
    warn: (message, fields) => {
      emit("WARN", message, fields);
    },
    error: (message, fields) => {
      emit("ERROR", message, fields);
    },
    child: (fields) => createLogger({ ...options, base: { ...base, ...fields } }),
  };
}

/** The process logger, at `LOG_LEVEL` (default `INFO`), writing to standard output. */
export const logger: Logger = createLogger({
  level: parseLevel(process.env["LOG_LEVEL"]),
  write: (line) => process.stdout.write(line),
  now: () => new Date(),
});
