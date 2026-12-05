import type { APIGatewayProxyEventV2 } from "aws-lambda";
import type { z } from "zod";
import { NotFoundError, ValidationError } from "../../../models/errors";

/** The JSON body parsed with `schema`; any failure is a `400 VALIDATION_ERROR` naming the fields. */
export function parseBody<T>(event: APIGatewayProxyEventV2, schema: z.ZodType<T>): T {
  let raw: unknown;
  try {
    const text = event.isBase64Encoded
      ? Buffer.from(event.body ?? "", "base64").toString("utf8")
      : event.body;
    raw = text === undefined || text.length === 0 ? {} : JSON.parse(text);
  } catch {
    throw new ValidationError("The request body is not valid JSON.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError("The request is not valid.", {
      fields: result.error.issues.map((issue) => issue.path.join(".") || "body"),
    });
  }
  return result.data;
}

/** A path parameter, which API Gateway guarantees for a matched route. */
export function pathParameter(event: APIGatewayProxyEventV2, name: string): string {
  const value = event.pathParameters?.[name];
  if (value === undefined || value.length === 0) throw new NotFoundError();
  return value;
}
