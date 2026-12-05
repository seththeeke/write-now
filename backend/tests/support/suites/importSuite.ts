import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";
import { upload, type Ticket } from "./uploadsSuite";

/**
 * Photo import (docs/specs/03-backend.md section 2.11 rule 4), shared by the
 * functional suite (fake OCR, any image) and the integration suite (Textract on a
 * photo of writing). `signIn` returns a Premium caller.
 */
export function importSuite(
  signIn: () => Promise<SignedIn>,
  photo: Buffer,
  expected: RegExp,
): void {
  it("imports a photo as a new letter with its confidence, and the letter owns the photo", async () => {
    const { client, headers } = await signIn();
    const granted = await client.request("POST", "/v1/uploads", {
      headers,
      body: { purpose: "IMPORT", contentType: "image/png", size: photo.length },
    });
    expect(granted.status).toBe(201);
    const ticket = granted.body as Ticket;
    const early = await client.request("POST", "/v1/letters/import", {
      headers,
      body: { uploadId: ticket.uploadId, title: "From a photo" },
    });
    expect(early).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_ERROR" } } });
    expect(await upload(ticket, photo)).toBe(204);
    const imported = await client.request("POST", "/v1/letters/import", {
      headers,
      body: { uploadId: ticket.uploadId, title: "From a photo" },
    });
    expect(imported.status).toBe(201);
    const result = imported.body as {
      letter: { id: string; title: string; content: { blocks: { runs: { text: string }[] }[] } };
      confidence: number;
    };
    expect(result.letter.title).toBe("From a photo");
    const text = result.letter.content.blocks
      .flatMap((block) => block.runs.map((run) => run.text))
      .join("\n");
    expect(text).toMatch(expected);
    expect(result.confidence).toBeGreaterThan(0);
    const missing = await client.request("POST", "/v1/letters/import", {
      headers,
      body: { uploadId: "not-an-upload", title: "x" },
    });
    expect(missing.status).toBe(400);
    expect(
      (await client.request("DELETE", `/v1/letters/${result.letter.id}`, { headers })).status,
    ).toBe(204);
  });
}
