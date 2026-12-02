import { describe, expect, it } from "vitest";
import { createLogger, logger, parseLevel, redact } from "../../src/logger";

const fixedNow = () => new Date("2026-12-01T12:00:00.000Z");

function capture(level: Parameters<typeof createLogger>[0]["level"]) {
  const lines: string[] = [];
  const log = createLogger({ level, write: (line) => lines.push(line), now: fixedNow });
  const entries = () => lines.map((line) => JSON.parse(line) as Record<string, unknown>);
  return { log, entries };
}

describe("redact", () => {
  it("keeps the first character and domain of an email", () => {
    expect(redact("from sam.writer@example.com to x@y.co")).toBe(
      "from s***@example.com to x***@y.co",
    );
  });

  it("walks arrays, objects and errors", () => {
    expect(
      redact({ list: ["a@b.com"], nested: { email: "jo@c.org" }, count: 3, none: null }),
    ).toEqual({
      list: ["a***@b.com"],
      nested: { email: "j***@c.org" },
      count: 3,
      none: null,
    });
    expect(redact(new Error("bad a@b.com"))).toEqual({ name: "Error", message: "bad a***@b.com" });
  });
});

describe("parseLevel", () => {
  it("accepts known levels and defaults to INFO", () => {
    expect(parseLevel("DEBUG")).toBe("DEBUG");
    expect(parseLevel("nonsense")).toBe("INFO");
    expect(parseLevel(undefined)).toBe("INFO");
  });
});

describe("createLogger", () => {
  it("writes one redacted JSON line per entry at or above the level", () => {
    const { log, entries } = capture("INFO");
    log.debug("hidden");
    log.info("shown", { email: "a@b.com" });
    log.warn("careful");
    log.error("broken");
    expect(entries()).toEqual([
      { level: "INFO", time: "2026-12-01T12:00:00.000Z", message: "shown", email: "a***@b.com" },
      { level: "WARN", time: "2026-12-01T12:00:00.000Z", message: "careful" },
      { level: "ERROR", time: "2026-12-01T12:00:00.000Z", message: "broken" },
    ]);
  });

  it("writes debug entries at DEBUG and carries child fields", () => {
    const { log, entries } = capture("DEBUG");
    log.child({ bundle: "health" }).child({ requestId: "r1" }).debug("detail");
    expect(entries()).toEqual([
      {
        level: "DEBUG",
        time: "2026-12-01T12:00:00.000Z",
        message: "detail",
        bundle: "health",
        requestId: "r1",
      },
    ]);
  });

  it("exports a process logger", () => {
    expect(typeof logger.info).toBe("function");
  });
});
