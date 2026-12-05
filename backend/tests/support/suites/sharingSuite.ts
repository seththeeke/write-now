import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";

const draft = {
  title: "For you",
  fontFamily: "Caveat",
  content: {
    version: 1,
    blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Only for your eyes" }] }],
  },
};

interface Result {
  url: string;
  letterCode?: string;
  qrUrl?: string;
  previousRecipient?: string;
}

/**
 * Sharing between two people (docs/specs/03-backend.md sections 2.5 and 2.12),
 * shared by the functional and integration suites. `signIn` returns a new user on
 * each call; `fetchQr` reads a QR image from where the stage serves it.
 */
export function sharingSuite(
  signIn: () => Promise<SignedIn>,
  fetchQr: (qrUrl: string) => Promise<Response>,
): void {
  it("seals a letter for one reader, who finds it in the inbox and opens it with the code", async () => {
    const author = await signIn();
    const reader = await signIn();
    const created = await author.client.request("POST", "/v1/letters", {
      headers: author.headers,
      body: draft,
    });
    const id = (created.body as { id: string }).id;
    const shared = await author.client.request("POST", `/v1/letters/${id}/share`, {
      headers: author.headers,
      body: { mode: "SECRET_CODE", visibility: "PRIVATE", receiverEmail: reader.email },
    });
    expect(shared.status).toBe(200);
    const { letterCode, url } = shared.body as Result;
    expect(url).toMatch(new RegExp(`/letters/${id}$`));
    expect(letterCode).toMatch(/^[A-Z2-9]{8}$/);

    const inbox = await reader.client.request("GET", "/v1/inbox", { headers: reader.headers });
    expect((inbox.body as { letters: unknown[] }).letters).toContainEqual(
      expect.objectContaining({ id, title: "For you", locked: true }),
    );
    const sealed = await reader.client.request("GET", `/v1/letters/${id}`, {
      headers: reader.headers,
    });
    expect(JSON.stringify(sealed.body)).not.toContain("Only for your eyes");
    const wrong = await reader.client.request("POST", "/v1/inbox/unlock", {
      headers: reader.headers,
      body: { letterId: id, code: "WRONGONE" },
    });
    expect(wrong.status).toBe(404);
    const opened = await reader.client.request("POST", "/v1/inbox/unlock", {
      headers: reader.headers,
      body: { letterId: id, code: String(letterCode).toLowerCase() },
    });
    expect(opened.status).toBe(200);
    expect(JSON.stringify(opened.body)).toContain("Only for your eyes");
    const asAuthor = await author.client.request("GET", `/v1/letters/${id}`, {
      headers: author.headers,
    });
    expect((asAuthor.body as { readAt?: number }).readAt).toEqual(expect.any(Number));
    await author.client.request("DELETE", `/v1/letters/${id}`, { headers: author.headers });
  });

  it("serves a public link to anyone, a private one to no one else, and a QR image", async () => {
    const author = await signIn();
    const reader = await signIn();
    const created = await author.client.request("POST", "/v1/letters", {
      headers: author.headers,
      body: draft,
    });
    const id = (created.body as { id: string }).id;
    const share = (body: unknown) =>
      author.client.request("POST", `/v1/letters/${id}/share`, { headers: author.headers, body });
    const link = (await share({ mode: "LINK", visibility: "PUBLIC" })).body as Result;
    expect(link.url).toMatch(new RegExp(`/view/${id}$`));
    const read = await author.client.request("GET", `/v1/public/letters/${id}`);
    expect(read).toMatchObject({ status: 200, body: { id, title: "For you" } });
    const qr = (
      await share({ mode: "QR_CODE", visibility: "PRIVATE", receiverEmail: reader.email })
    ).body as Result;
    expect((await author.client.request("GET", `/v1/public/letters/${id}`)).status).toBe(404);
    const image = await fetchQr(String(qr.qrUrl));
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/png");
    const replaced = (
      await share({ mode: "LINK", visibility: "PRIVATE", receiverEmail: author.email })
    ).body as Result;
    expect(replaced.previousRecipient).toBe(reader.email.toLowerCase());
    const stranger = await reader.client.request("POST", `/v1/letters/${id}/share`, {
      headers: reader.headers,
      body: { mode: "LINK", visibility: "PUBLIC" },
    });
    expect(stranger.status).toBe(404);
    await author.client.request("DELETE", `/v1/letters/${id}`, { headers: author.headers });
  });

  it("stops unlock attempts after ten an hour", async () => {
    const reader = await signIn();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 11; attempt += 1) {
      const reply = await reader.client.request("POST", "/v1/inbox/unlock", {
        headers: reader.headers,
        body: { letterId: "no-such-letter", code: "AAAAAAAA" },
      });
      statuses.push(reply.status);
    }
    expect(statuses.slice(0, 10).every((status) => status === 404)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
}
