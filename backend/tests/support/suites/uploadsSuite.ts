import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";

/* The smallest valid PNG: one transparent pixel. */
export const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

export interface Ticket {
  uploadId: string;
  url: string;
  fields: Record<string, string>;
}

/** Sends the file the way a browser does: the grant's fields, then the file, as form data. */
export async function upload(ticket: Ticket, body: Buffer, type = "image/png"): Promise<number> {
  const form = new FormData();
  for (const [name, value] of Object.entries(ticket.fields)) form.append(name, value);
  form.append("file", new Blob([body], { type }), "image.png");
  return (await fetch(ticket.url, { method: "POST", body: form })).status;
}

/**
 * Uploads and letter images (docs/specs/03-backend.md section 2.11), shared by the
 * functional suite and the integration suite.
 */
export function uploadsSuite(signIn: () => Promise<SignedIn>): void {
  it("uploads an image through a grant, references it from a letter and reads it back", async () => {
    const { client, headers } = await signIn();
    const granted = await client.request("POST", "/v1/uploads", {
      headers,
      body: { purpose: "LETTER_IMAGE", contentType: "image/png", size: PIXEL.length },
    });
    expect(granted).toMatchObject({ status: 201 });
    const ticket = granted.body as Ticket;
    const content = {
      version: 1,
      blocks: [{ type: "image", attachmentId: ticket.uploadId, alt: "A pixel", size: "SMALL" }],
    };
    const early = await client.request("POST", "/v1/letters", {
      headers,
      body: { title: "Too soon", fontFamily: "Caveat", content },
    });
    expect(early).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_ERROR" } } });

    expect(await upload(ticket, PIXEL)).toBe(204);
    const created = await client.request("POST", "/v1/letters", {
      headers,
      body: { title: "With a picture", fontFamily: "Caveat", content },
    });
    expect(created).toMatchObject({ status: 201 });
    const letter = created.body as { id: string; imageUrls: Record<string, string> };
    const url = letter.imageUrls[ticket.uploadId];
    expect(url).toBeDefined();
    const image = await fetch(url ?? "");
    expect(image.status).toBe(200);
    expect(Buffer.from(await image.arrayBuffer())).toEqual(PIXEL);

    expect((await client.request("DELETE", `/v1/letters/${letter.id}`, { headers })).status).toBe(
      204,
    );
  });

  it("refuses other types, oversized files, imports without Premium, and files over the declared size", async () => {
    const { client, headers } = await signIn();
    const gif = await client.request("POST", "/v1/uploads", {
      headers,
      body: { purpose: "LETTER_IMAGE", contentType: "image/gif", size: 10 },
    });
    expect(gif).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_ERROR" } } });
    const big = await client.request("POST", "/v1/uploads", {
      headers,
      body: { purpose: "LETTER_IMAGE", contentType: "image/png", size: 11 * 1024 * 1024 },
    });
    expect(big.status).toBe(400);
    const importing = await client.request("POST", "/v1/uploads", {
      headers,
      body: { purpose: "IMPORT", contentType: "image/png", size: 10 },
    });
    expect(importing).toMatchObject({ status: 402, body: { error: { code: "PREMIUM_REQUIRED" } } });
    const granted = await client.request("POST", "/v1/uploads", {
      headers,
      body: { purpose: "LETTER_IMAGE", contentType: "image/png", size: 4 },
    });
    expect(await upload(granted.body as Ticket, PIXEL)).toBe(400);
  });
}
