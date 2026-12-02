import { describe, expect, it } from "vitest";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitedError,
  TerminalError,
  TransientError,
  UnauthorizedError,
  ValidationError,
} from "../../../src/models/errors";

describe("error hierarchy", () => {
  it.each([
    [
      new ValidationError("bad", { field: "title" }),
      "ValidationError",
      400,
      "VALIDATION_ERROR",
      { field: "title" },
    ],
    [new UnauthorizedError(), "UnauthorizedError", 401, "UNAUTHORIZED", {}],
    [new ForbiddenError(), "ForbiddenError", 403, "FORBIDDEN", {}],
    [
      new ForbiddenError("no", "AI_CONSENT_REQUIRED"),
      "ForbiddenError",
      403,
      "AI_CONSENT_REQUIRED",
      {},
    ],
    [new NotFoundError(), "NotFoundError", 404, "NOT_FOUND", {}],
    [new ConflictError("taken"), "ConflictError", 409, "CONFLICT", {}],
    [
      new ConflictError("stale", "REVISION_CONFLICT", { revision: 3 }),
      "ConflictError",
      409,
      "REVISION_CONFLICT",
      { revision: 3 },
    ],
    [
      new RateLimitedError("slow down", { retryAfter: 60 }),
      "RateLimitedError",
      429,
      "RATE_LIMITED",
      { retryAfter: 60 },
    ],
    [new TransientError("try later"), "TransientError", 503, "UNAVAILABLE", {}],
    [new TerminalError("broken"), "TerminalError", 500, "INTERNAL", {}],
  ])("%s has its name, status, code and details", (error, name, status, code, details) => {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.httpStatus).toBe(status);
    expect(error.code).toBe(code);
    expect(error.details).toEqual(details);
  });

  it("uses default messages", () => {
    expect(new UnauthorizedError().message).toBe("Sign in to continue.");
    expect(new ForbiddenError().message).toBe("This action is not allowed.");
    expect(new NotFoundError().message).toBe("Not found.");
  });
});
