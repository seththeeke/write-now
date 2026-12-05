import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";

const draft = (title: string) => ({
  title,
  fontFamily: "Caveat",
  content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: title }] }] },
});

async function sendLetter(author: SignedIn, readerEmail: string, title: string): Promise<string> {
  const created = await author.client.request("POST", "/v1/letters", {
    headers: author.headers,
    body: draft(title),
  });
  const id = (created.body as { id: string }).id;
  await author.client.request("POST", `/v1/letters/${id}/share`, {
    headers: author.headers,
    body: { mode: "LINK", visibility: "PRIVATE", receiverEmail: readerEmail, notifyReceiver: true },
  });
  return id;
}

const inboxIds = async (reader: SignedIn): Promise<string[]> =>
  (
    (await reader.client.request("GET", "/v1/inbox", { headers: reader.headers })).body as {
      letters: { id: string }[];
    }
  ).letters.map((letter) => letter.id);

/**
 * Blocks and reports between two people (docs/specs/03-backend.md section 2.8),
 * shared by the functional and integration suites.
 */
export function safetySuite(signIn: () => Promise<SignedIn>): void {
  it("hides a blocked author's letters from the reader's inbox until unblocked", async () => {
    const author = await signIn();
    const reader = await signIn();
    const first = await sendLetter(author, reader.email, "Before the block");
    expect(await inboxIds(reader)).toContain(first);
    const blocked = await reader.client.request("POST", "/v1/blocks", {
      headers: reader.headers,
      body: { letterId: first },
    });
    expect(blocked.status).toBe(204);
    const second = await sendLetter(author, reader.email, "After the block");
    expect(await inboxIds(reader)).not.toContain(second);
    const list = await reader.client.request("GET", "/v1/blocks", { headers: reader.headers });
    const blocks = (list.body as { blocks: { accountId: string }[] }).blocks;
    expect(blocks).toHaveLength(1);
    const authorId = blocks[0]?.accountId ?? "";
    const self = await reader.client.request("POST", "/v1/blocks", {
      headers: reader.headers,
      body: { accountId: "no-such-account" },
    });
    expect(self.status).toBe(404);
    expect(
      (await reader.client.request("DELETE", `/v1/blocks/${authorId}`, { headers: reader.headers }))
        .status,
    ).toBe(204);
    expect(await inboxIds(reader)).toEqual(expect.arrayContaining([first, second]));
    for (const id of [first, second])
      await author.client.request("DELETE", `/v1/letters/${id}`, { headers: author.headers });
  });

  it("takes a reported letter out of the reporter's inbox at once", async () => {
    const author = await signIn();
    const reader = await signIn();
    const id = await sendLetter(author, reader.email, "Unwanted");
    const bad = await reader.client.request("POST", "/v1/reports", {
      headers: reader.headers,
      body: { letterId: id, reason: "NOPE" },
    });
    expect(bad.status).toBe(400);
    const stranger = await author.client.request("POST", "/v1/reports", {
      headers: author.headers,
      body: { letterId: "no-such-letter", reason: "SPAM" },
    });
    expect(stranger.status).toBe(404);
    const reported = await reader.client.request("POST", "/v1/reports", {
      headers: reader.headers,
      body: { letterId: id, reason: "SPAM", details: "Unsolicited" },
    });
    expect(reported.status).toBe(204);
    expect(await inboxIds(reader)).not.toContain(id);
    await author.client.request("DELETE", `/v1/letters/${id}`, { headers: author.headers });
  });
}
