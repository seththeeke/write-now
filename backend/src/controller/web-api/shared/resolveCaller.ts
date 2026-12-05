import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { ForbiddenError, UnauthorizedError } from "../../../models/errors";
import type { Tier } from "./route";

/** Who is calling, from the verified token (docs/specs/03-backend.md section 2.1 rule 1). */
export interface Caller {
  /** The Cognito `sub`. */
  sub: string;
  /** Lowercase; absent when the token carries none. */
  email?: string;
  emailVerified: boolean;
  groups: string[];
  tier: Exclude<Tier, "PUBLIC">;
}

export interface ResolveOptions {
  /**
   * Accepts `x-dev-caller: <tier>:<sub>:<email>` in place of a token. Only the
   * local server sets it (docs/specs/03-backend.md section 6); deployed handlers
   * never do, so the header carries no weight there.
   */
  allowDevHeader: boolean;
}

type Claims = Record<string, string | number | boolean | string[] | undefined>;

/** `cognito:groups` arrives as an array, a bracketed list or a single name. */
export function parseGroups(value: Claims[string]): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || value.length === 0) return [];
  return value
    .replace(/^\[|\]$/g, "")
    .split(/[\s,]+/)
    .filter((group) => group.length > 0);
}

function fromDevHeader(header: string): Caller {
  const match = /^(USER|ADMIN):([^:]+):(.+@.+)$/.exec(header);
  if (match === null)
    throw new UnauthorizedError("x-dev-caller must be <USER|ADMIN>:<sub>:<email>.");
  const [, tier = "USER", sub = "", email = ""] = match;
  return {
    sub,
    email: email.toLowerCase(),
    emailVerified: true,
    groups: tier === "ADMIN" ? ["admin"] : [],
    tier: tier === "ADMIN" ? "ADMIN" : "USER",
  };
}

/** The caller of an authenticated route, from the JWT authorizer's claims or the dev header. */
export function resolveCaller(event: APIGatewayProxyEventV2, options: ResolveOptions): Caller {
  const devHeader = event.headers["x-dev-caller"];
  if (options.allowDevHeader && devHeader !== undefined) return fromDevHeader(devHeader);
  const context = event.requestContext as { authorizer?: { jwt?: { claims?: Claims } } };
  const claims = context.authorizer?.jwt?.claims;
  const sub = claims?.["sub"];
  if (claims === undefined || typeof sub !== "string" || sub.length === 0)
    throw new UnauthorizedError();
  const email = claims["email"];
  const groups = parseGroups(claims["cognito:groups"]);
  return {
    sub,
    ...(typeof email === "string" ? { email: email.toLowerCase() } : {}),
    emailVerified: claims["email_verified"] === true || claims["email_verified"] === "true",
    groups,
    tier: groups.includes("admin") ? "ADMIN" : "USER",
  };
}

/** Rejects a caller below the route's minimum tier. */
export function requireTier(caller: Caller, minimum: Exclude<Tier, "PUBLIC">): void {
  if (minimum === "ADMIN" && caller.tier !== "ADMIN")
    throw new ForbiddenError("Administrators only.");
}
