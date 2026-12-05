import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { describe, expect, it } from "vitest";
import {
  parseGroups,
  requireTier,
  resolveCaller,
} from "../../../../../src/controller/web-api/shared/resolveCaller";

const event = (
  headers: Record<string, string>,
  claims?: Record<string, unknown>,
): APIGatewayProxyEventV2 =>
  ({
    headers,
    requestContext: claims === undefined ? {} : { authorizer: { jwt: { claims } } },
  }) as unknown as APIGatewayProxyEventV2;

describe("resolveCaller", () => {
  it("reads sub, email, verification and groups from the token claims", () => {
    expect(
      resolveCaller(
        event(
          {},
          {
            sub: "s1",
            email: "Ada@Example.com",
            email_verified: "true",
            "cognito:groups": "[admin]",
          },
        ),
        {
          allowDevHeader: false,
        },
      ),
    ).toEqual({
      sub: "s1",
      email: "ada@example.com",
      emailVerified: true,
      groups: ["admin"],
      tier: "ADMIN",
    });
    expect(
      resolveCaller(event({}, { sub: "s2", email_verified: false }), { allowDevHeader: false }),
    ).toEqual({
      sub: "s2",
      emailVerified: false,
      groups: [],
      tier: "USER",
    });
  });

  it("rejects a request without a subject", () => {
    expect(() => resolveCaller(event({}), { allowDevHeader: false })).toThrow("Sign in");
    expect(() => resolveCaller(event({}, { sub: "" }), { allowDevHeader: false })).toThrow(
      "Sign in",
    );
  });

  it("accepts the dev header only when allowed, and only well formed", () => {
    const dev = event({ "x-dev-caller": "ADMIN:dev-1:Root@Example.com" });
    expect(resolveCaller(dev, { allowDevHeader: true })).toEqual({
      sub: "dev-1",
      email: "root@example.com",
      emailVerified: true,
      groups: ["admin"],
      tier: "ADMIN",
    });
    expect(
      resolveCaller(event({ "x-dev-caller": "USER:u:u@x.y" }), { allowDevHeader: true }).tier,
    ).toBe("USER");
    expect(() => resolveCaller(dev, { allowDevHeader: false })).toThrow("Sign in");
    expect(() =>
      resolveCaller(event({ "x-dev-caller": "GOD:x:y" }), { allowDevHeader: true }),
    ).toThrow("x-dev-caller");
  });

  it("parses every form of cognito:groups", () => {
    expect(parseGroups(["a", "b"])).toEqual(["a", "b"]);
    expect(parseGroups("[admin editors]")).toEqual(["admin", "editors"]);
    expect(parseGroups("admin")).toEqual(["admin"]);
    expect(parseGroups("")).toEqual([]);
    expect(parseGroups(undefined)).toEqual([]);
  });

  it("requires the admin tier where a route needs it", () => {
    const user = { sub: "s", emailVerified: true, groups: [], tier: "USER" as const };
    expect(() => {
      requireTier(user, "ADMIN");
    }).toThrow("Administrators only.");
    expect(() => {
      requireTier(user, "USER");
    }).not.toThrow();
  });
});
