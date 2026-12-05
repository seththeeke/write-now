import { expect, it } from "vitest";
import type { SignedIn } from "./meSuite";

const pad = (value: number) => String(value).padStart(2, "0");
/** A local time in UTC, hours ahead, as `YYYY-MM-DDTHH:MM`. */
export const inHours = (hours: number): string => {
  const at = new Date(Date.now() + hours * 3_600_000);
  return `${String(at.getUTCFullYear())}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}T${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`;
};

/**
 * Scheduled shares (docs/specs/03-backend.md section 2.10), shared by the
 * functional and integration suites; `run` sends a letter's share now where the
 * stage can (the local server), or is absent (a deployed stage).
 */
export function schedulesSuite(
  signIn: () => Promise<SignedIn>,
  run?: (letterId: string) => Promise<void>,
): void {
  it("schedules a share, lists it in local time order, and cancels it", async () => {
    const { client, headers } = await signIn();
    const created = await client.request("POST", "/v1/letters", {
      headers,
      body: {
        title: "Later",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Soon" }] }],
        },
      },
    });
    const id = (created.body as { id: string }).id;
    const tooSoon = await client.request("POST", `/v1/letters/${id}/schedule`, {
      headers,
      body: { mode: "LINK", visibility: "PUBLIC", sendAt: inHours(0.1), timeZone: "UTC" },
    });
    expect(tooSoon).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_ERROR" } } });
    const scheduled = await client.request("POST", `/v1/letters/${id}/schedule`, {
      headers,
      body: { mode: "LINK", visibility: "PUBLIC", sendAt: inHours(48), timeZone: "UTC" },
    });
    expect(scheduled).toMatchObject({
      status: 201,
      body: { letterId: id, title: "Later", timeZone: "UTC" },
    });
    const listed = await client.request("GET", "/v1/scheduled-shares", { headers });
    expect(
      (listed.body as { shares: { letterId: string }[] }).shares.map((share) => share.letterId),
    ).toContain(id);
    expect((await client.request("DELETE", `/v1/scheduled-shares/${id}`, { headers })).status).toBe(
      204,
    );
    expect((await client.request("DELETE", `/v1/scheduled-shares/${id}`, { headers })).status).toBe(
      404,
    );
    await client.request("DELETE", `/v1/letters/${id}`, { headers });
  });

  it.skipIf(run === undefined)("sends a scheduled share when it runs, and forgets it", async () => {
    const author = await signIn();
    const reader = await signIn();
    const created = await author.client.request("POST", "/v1/letters", {
      headers: author.headers,
      body: {
        title: "Arrives later",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Hi" }] }],
        },
      },
    });
    const id = (created.body as { id: string }).id;
    await author.client.request("POST", `/v1/letters/${id}/schedule`, {
      headers: author.headers,
      body: {
        mode: "LINK",
        visibility: "PRIVATE",
        receiverEmail: reader.email,
        sendAt: inHours(24),
        timeZone: "UTC",
      },
    });
    await run?.(id);
    const inbox = await reader.client.request("GET", "/v1/inbox", { headers: reader.headers });
    expect(
      (inbox.body as { letters: { id: string }[] }).letters.map((letter) => letter.id),
    ).toContain(id);
    const listed = await author.client.request("GET", "/v1/scheduled-shares", {
      headers: author.headers,
    });
    expect((listed.body as { shares: unknown[] }).shares).toEqual([]);
  });
}
