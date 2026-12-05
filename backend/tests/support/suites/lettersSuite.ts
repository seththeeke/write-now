import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";

const draft = {
  title: "Suite letter",
  fontFamily: "Caveat",
  stationeryKey: "alphabet/A.png",
  content: {
    version: 1,
    blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Hello from the suite" }] }],
  },
};

/**
 * The letter lifecycle (docs/specs/03-backend.md section 2.2), shared by the
 * functional suite and the integration suite. `signIn` returns a new user on
 * each call, so the second one is a stranger to the first one's letters.
 */
export function lettersSuite(signIn: () => Promise<SignedIn>): void {
  it("creates, reads, lists, saves with revisions and deletes a letter", async () => {
    const { client, headers } = await signIn();
    const created = await client.request("POST", "/v1/letters", { headers, body: draft });
    expect(created.status).toBe(201);
    const letter = created.body as { id: string; revision: number };
    expect(letter.revision).toBe(0);

    const read = await client.request("GET", `/v1/letters/${letter.id}`, { headers });
    expect(read.body).toMatchObject({
      title: "Suite letter",
      isAuthor: true,
      share: { shareType: "DRAFT" },
    });

    const listed = await client.request("GET", "/v1/letters", { headers });
    expect((listed.body as { letters: { id: string; preview: string }[] }).letters).toContainEqual(
      expect.objectContaining({ id: letter.id, preview: "Hello from the suite" }),
    );

    const saved = await client.request("PATCH", `/v1/letters/${letter.id}`, {
      headers,
      body: { expectedRevision: 0, title: "Renamed" },
    });
    expect(saved).toMatchObject({ status: 200, body: { revision: 1 } });
    const stale = await client.request("PATCH", `/v1/letters/${letter.id}`, {
      headers,
      body: { expectedRevision: 0, title: "Stale" },
    });
    expect(stale).toMatchObject({
      status: 409,
      body: { error: { code: "REVISION_CONFLICT", details: { revision: 1 } } },
    });
    const after = await client.request("GET", `/v1/letters/${letter.id}`, { headers });
    expect(after.body).toMatchObject({
      title: "Renamed",
      fontFamily: "Caveat",
      stationeryKey: "alphabet/A.png",
    });

    expect((await client.request("DELETE", `/v1/letters/${letter.id}`, { headers })).status).toBe(
      204,
    );
    expect((await client.request("GET", `/v1/letters/${letter.id}`, { headers })).status).toBe(404);
  });

  it("answers 404 to another account on every letter route (L-1), and validates requests", async () => {
    const owner = await signIn();
    const stranger = await signIn();
    const created = await owner.client.request("POST", "/v1/letters", {
      headers: owner.headers,
      body: draft,
    });
    const id = (created.body as { id: string }).id;
    const { client, headers } = stranger;
    expect((await client.request("GET", `/v1/letters/${id}`, { headers })).status).toBe(404);
    expect(
      (
        await client.request("PATCH", `/v1/letters/${id}`, {
          headers,
          body: { expectedRevision: 0, title: "x" },
        })
      ).status,
    ).toBe(404);
    expect((await client.request("DELETE", `/v1/letters/${id}`, { headers })).status).toBe(404);
    const bad = await owner.client.request("POST", "/v1/letters", {
      headers: owner.headers,
      body: { ...draft, content: { version: 1, blocks: [] } },
    });
    expect(bad).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_ERROR" } } });
    expect((await owner.client.request("GET", "/v1/letters")).status).toBe(401);
    await owner.client.request("DELETE", `/v1/letters/${id}`, { headers: owner.headers });
  });
}
