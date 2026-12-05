import { expect, it } from "vitest";
import type { ApiClient } from "../http";

/** A signed-in caller of the HTTP suite: a client, the headers that sign it in, and its email. */
export interface SignedIn {
  client: ApiClient;
  headers: Record<string, string>;
  email: string;
}

/**
 * `GET` and `PATCH /v1/me`, shared by the functional suite (dev header) and the
 * integration suite (an `itest-` user's ID token), so both assert the same contract.
 */
export function meSuite(signIn: () => Promise<SignedIn>): void {
  it("provisions the account on first use and returns it the same afterwards", async () => {
    const { client, headers, email } = await signIn();
    const first = await client.request("GET", "/v1/me", { headers });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({
      email,
      tier: "FREE",
      isAdmin: false,
      preferences: { emailOnShareConfirmation: true, emailOnReceived: true, emailOnOpened: true },
      currentTermsVersion: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as unknown,
    });
    const again = await client.request("GET", "/v1/me", { headers });
    expect((again.body as { id: string }).id).toBe((first.body as { id: string }).id);
  });

  it("updates names, preferences and the accepted terms, and validates them", async () => {
    const { client, headers } = await signIn();
    const patched = await client.request("PATCH", "/v1/me", {
      headers,
      body: { firstName: "Itest", emailOnOpened: false, termsAcceptedVersion: "2026-12-01" },
    });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({
      firstName: "Itest",
      termsAcceptedVersion: "2026-12-01",
      preferences: { emailOnOpened: false },
    });
    const bad = await client.request("PATCH", "/v1/me", {
      headers,
      body: { firstName: "x".repeat(51) },
    });
    expect(bad).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_ERROR" } } });
  });

  it("refuses a request without a token", async () => {
    const { client } = await signIn();
    expect((await client.request("GET", "/v1/me")).status).toBe(401);
  });
}
