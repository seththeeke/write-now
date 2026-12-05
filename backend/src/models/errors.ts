/**
 * The typed error hierarchy (docs/standards/coding-conventions.md section 3). API
 * controllers map these to HTTP status codes through `httpStatus` and `code`;
 * asynchronous controllers rethrow them so retries route on `name`.
 */

export abstract class AppError extends Error {
  abstract readonly httpStatus: number;
  readonly code: string;
  readonly details: Record<string, unknown>;

  constructor(code: string, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  override readonly name = "ValidationError";
  readonly httpStatus = 400;
  constructor(message: string, details: Record<string, unknown> = {}) {
    super("VALIDATION_ERROR", message, details);
  }
}

export class UnauthorizedError extends AppError {
  override readonly name = "UnauthorizedError";
  readonly httpStatus = 401;
  constructor(message = "Sign in to continue.") {
    super("UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends AppError {
  override readonly name = "ForbiddenError";
  readonly httpStatus = 403;
  constructor(message = "This action is not allowed.", code = "FORBIDDEN") {
    super(code, message);
  }
}

/** A feature the account's plan does not include: `PREMIUM_REQUIRED`, `LETTER_LIMIT_REACHED`. */
export class PaymentRequiredError extends AppError {
  override readonly name = "PaymentRequiredError";
  readonly httpStatus = 402;
  constructor(message: string, code = "PREMIUM_REQUIRED") {
    super(code, message);
  }
}

export class NotFoundError extends AppError {
  override readonly name = "NotFoundError";
  readonly httpStatus = 404;
  constructor(message = "Not found.") {
    super("NOT_FOUND", message);
  }
}

export class ConflictError extends AppError {
  override readonly name = "ConflictError";
  readonly httpStatus = 409;
  constructor(message: string, code = "CONFLICT", details: Record<string, unknown> = {}) {
    super(code, message, details);
  }
}

export class RateLimitedError extends AppError {
  override readonly name = "RateLimitedError";
  readonly httpStatus = 429;
  constructor(message: string, details: Record<string, unknown> = {}) {
    super("RATE_LIMITED", message, details);
  }
}

/** A failure worth retrying: throttling, a timeout, a dependency's 5xx. */
export class TransientError extends AppError {
  override readonly name = "TransientError";
  readonly httpStatus = 503;
  constructor(message: string) {
    super("UNAVAILABLE", message);
  }
}

/** A failure that retrying cannot fix. */
export class TerminalError extends AppError {
  override readonly name = "TerminalError";
  readonly httpStatus = 500;
  constructor(message: string) {
    super("INTERNAL", message);
  }
}
