import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";

const draft = (folderId?: string) => ({
  title: "Filed",
  fontFamily: "Caveat",
  content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }] },
  ...(folderId === undefined ? {} : { folderId }),
});

/** Folders (docs/specs/03-backend.md section 2.9), shared by the functional and integration suites. */
export function foldersSuite(signIn: () => Promise<SignedIn>): void {
  it("creates, renames, files letters in and deletes a folder, unfiling its letters", async () => {
    const { client, headers } = await signIn();
    const created = await client.request("POST", "/v1/folders", {
      headers,
      body: { name: "  Family " },
    });
    expect(created).toMatchObject({ status: 201, body: { name: "Family" } });
    const id = (created.body as { id: string }).id;
    expect(
      (await client.request("POST", "/v1/folders", { headers, body: { name: "" } })).status,
    ).toBe(400);
    const renamed = await client.request("PATCH", `/v1/folders/${id}`, {
      headers,
      body: { name: "Kin" },
    });
    expect(renamed.body).toMatchObject({ id, name: "Kin" });
    const listed = await client.request("GET", "/v1/folders", { headers });
    expect(
      (listed.body as { folders: { id: string }[] }).folders.map((folder) => folder.id),
    ).toEqual([id]);
    const letter = await client.request("POST", "/v1/letters", { headers, body: draft(id) });
    const letterId = (letter.body as { id: string }).id;
    const inFolder = await client.request("GET", `/v1/letters?folderId=${id}`, { headers });
    expect((inFolder.body as { letters: { id: string }[] }).letters.map((item) => item.id)).toEqual(
      [letterId],
    );
    expect(
      (await client.request("POST", "/v1/letters", { headers, body: draft("not-mine") })).status,
    ).toBe(400);
    expect((await client.request("DELETE", `/v1/folders/${id}`, { headers })).status).toBe(204);
    expect(
      (await client.request("PATCH", `/v1/folders/${id}`, { headers, body: { name: "Gone" } }))
        .status,
    ).toBe(404);
    const unfiled = await client.request("GET", "/v1/letters?folderId=none", { headers });
    expect(
      (unfiled.body as { letters: { id: string }[] }).letters.map((item) => item.id),
    ).toContain(letterId);
    await client.request("DELETE", `/v1/letters/${letterId}`, { headers });
  });
}
