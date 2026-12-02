import type { APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { AppError } from "../../../models/errors";
import type { ErrorResponse } from "../../../models/api/error";

export type ApiResult = APIGatewayProxyStructuredResultV2 & { statusCode: number };

const JSON_HEADERS = { "content-type": "application/json", "cache-control": "no-store" };

export function json(statusCode: number, body: unknown): ApiResult {
  return { statusCode, headers: JSON_HEADERS, body: JSON.stringify(body) };
}

export function noContent(): ApiResult {
  return { statusCode: 204, headers: { "cache-control": "no-store" } };
}

/**
 * Maps an error to the API error shape. A 5xx never carries the internal message,
 * so AWS error text and stack traces stay in the logs.
 */
export function errorResponse(error: unknown): ApiResult {
  if (error instanceof AppError && error.httpStatus < 500) {
    const body: ErrorResponse = {
      error: { code: error.code, message: error.message, details: error.details },
    };
    return json(error.httpStatus, body);
  }
  const status = error instanceof AppError ? error.httpStatus : 500;
  const code = error instanceof AppError ? error.code : "INTERNAL";
  const body: ErrorResponse = {
    error: { code, message: "Something went wrong. Please try again.", details: {} },
  };
  return json(status, body);
}
