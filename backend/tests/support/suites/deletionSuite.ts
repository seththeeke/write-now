import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";

const draft = {
  title: "Soon gone",
  fontFamily: "Caveat",
  content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }] },
};

/**
 * `DELETE /v1/me` (docs/specs/03-backend.md section 2.1 rule 5), shared by the
 * functional and integration suites. The check after deletion uses the public
 * route, since a signed-in request would provision a new account.
 */
export function deletionSuite(signIn: () => Promise<SignedIn>): void {
  it("deletes the account and its letters once confirmed", async () => {
    const { client, headers } = await signIn();
    expect((await client.request("GET", "/v1/me", { headers })).status).toBe(200);
    const letter = await client.request("POST", "/v1/letters", { headers, body: draft });
    const letterId = (letter.body as { id: string }).id;
    const shared = await client.request("POST", `/v1/letters/${letterId}/share`, {
      headers,
      body: { mode: "LINK", visibility: "PUBLIC", notifyReceiver: false },
    });
    expect(shared.status).toBe(200);
    expect((await client.request("GET", `/v1/public/letters/${letterId}`)).status).toBe(200);
    const unconfirmed = await client.request("DELETE", "/v1/me", {
      headers,
      body: { confirm: "yes" },
    });
    expect(unconfirmed.status).toBe(400);
    const deleted = await client.request("DELETE", "/v1/me", {
      headers,
      body: { confirm: "DELETE" },
    });
    expect(deleted.status).toBe(204);
    expect((await client.request("GET", `/v1/public/letters/${letterId}`)).status).toBe(404);
  });
}
