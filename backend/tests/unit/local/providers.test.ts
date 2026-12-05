import { describe, expect, it } from "vitest";
import { createProviders } from "../../../src/local/providers";
import { loadSettings } from "../../../src/local/settings";
import { apiEvent, memoryLogger } from "../../support/events";

describe("createProviders", () => {
  const providers = createProviders(loadSettings({ APP_PRESET: "ci" }), memoryLogger().log);

  it("builds the health router for the LOCAL stage", async () => {
    const result = await providers.routers["health"]?.(apiEvent("GET /v1/health"));
    expect(JSON.parse(result?.body ?? "")).toEqual({ status: "OK", stage: "LOCAL" });
  });

  it("reports each capability's chosen implementation", () => {
    expect(providers.status()).toEqual([
      {
        name: "storage",
        implementation: "memory",
        available: true,
        detail: "In-memory DAOs; state lasts until the server stops or /local/reset.",
      },
      {
        name: "llm",
        implementation: "fake",
        available: true,
        detail: "No provider uses this capability yet.",
      },
      {
        name: "auth",
        implementation: "mock",
        available: true,
        detail: "No provider uses this capability yet.",
      },
      {
        name: "email",
        implementation: "recording",
        available: true,
        detail: "Records emails at GET /local/recorded/email.",
      },
      {
        name: "blobs",
        implementation: "memory",
        available: true,
        detail: "In-memory blobs; they last until the server stops or /local/reset.",
      },
      {
        name: "events",
        implementation: "inprocess",
        available: true,
        detail: "Dispatches events to the notifications controller in process.",
      },
      {
        name: "scheduler",
        implementation: "recording",
        available: true,
        detail: "Records schedules; POST /local/run/scheduled-share/<letterId> runs one.",
      },
      {
        name: "idp",
        implementation: "memory",
        available: true,
        detail: "An in-memory user directory; POST /local/run/migrate-users runs the migration.",
      },
      {
        name: "ocr",
        implementation: "fake",
        available: true,
        detail: "Fixed text for every photo.",
      },
    ]);
  });

  it("sends a share's emails in process and records them", async () => {
    const local = createProviders(loadSettings({ APP_PRESET: "ci" }), memoryLogger().log);
    const headers = { "x-dev-caller": "USER:s1:ada@x.co" };
    const letters = local.routers["letters"];
    if (letters === undefined) throw new Error("no letters router");
    const created = await letters({
      ...apiEvent("POST /v1/letters"),
      headers,
      body: JSON.stringify({
        title: "Hi",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }],
        },
      }),
    });
    const id = (JSON.parse(String(created.body)) as { id: string }).id;
    await letters({
      ...apiEvent("POST /v1/letters/{id}/share"),
      headers,
      pathParameters: { id },
      body: JSON.stringify({
        mode: "LINK",
        visibility: "PRIVATE",
        receiverEmail: "bob@x.co",
        notifyReceiver: true,
      }),
    });
    await local.eventsSettled();
    expect(local.recordedEmail.map((email) => email.to)).toEqual(["ada@x.co", "bob@x.co"]);
  });

  it("reports SES when the email setting asks for it", () => {
    const ses = createProviders(
      loadSettings({ APP_PRESET: "ci", APP_EMAIL: "ses" }),
      memoryLogger().log,
    );
    expect(ses.status().find((status) => status.name === "email")?.detail).toBe(
      "SES v2 with the project profile.",
    );
  });

  it("resets the in-memory storage", async () => {
    await providers.storage.accounts.ensureClaim({ id: "a", email: "a@b.co" });
    await providers.storage.letters.create({
      id: "l",
      accountId: "a",
      title: "",
      authorization: "PRIVATE",
      createdTimestamp: 1,
      lastModifiedTimestamp: 1,
      revision: 0,
    });
    providers.reset();
    expect(await providers.storage.letters.get("l")).toBeUndefined();
  });
});
