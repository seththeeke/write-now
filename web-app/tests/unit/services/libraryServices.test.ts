import { describe, expect, it, vi } from "vitest";
import {
  createLiveInboxService,
  createLiveLibraryService,
  createLiveScheduledService,
} from "../../../src/services/live/liveLibraryService";
import { createMemoryLibrary } from "../../../src/services/memory/memoryLibraryService";
import { jsonResponse } from "../support/render";

const letter = {
  id: "l1",
  accountId: "a",
  isAuthor: true,
  title: "",
  content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }] },
  fontFamily: "Caveat",
  revision: 4,
  createdTimestamp: 1,
  lastModifiedTimestamp: 2,
  share: { shareType: "DRAFT", authorization: "PRIVATE", locked: false },
  imageUrls: {},
};

function stubFetch(reply: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ url, ...(init === undefined ? {} : { init }) });
      return Promise.resolve(reply(url, init));
    }),
  );
  return calls;
}

const auth = () => Promise.resolve({ authorization: "Bearer t" });

describe("live library services", () => {
  it("lists letters with query parameters and moves a letter at its current revision", async () => {
    const calls = stubFetch((url, init) => {
      if (url.includes("/v1/letters?") || url.endsWith("/v1/letters"))
        return jsonResponse(200, { letters: [] });
      if (init?.method === "PATCH")
        return jsonResponse(200, { revision: 5, lastModifiedTimestamp: 3 });
      return jsonResponse(200, letter);
    });
    const service = createLiveLibraryService("https://api.test", auth);
    await service.letters({ folderId: "none", cursor: "c" });
    expect(calls[0]?.url).toBe("https://api.test/v1/letters?folderId=none&cursor=c");
    await service.letters({});
    expect(calls[1]?.url).toBe("https://api.test/v1/letters");
    await service.moveLetter("l1", "f1");
    expect(JSON.parse(calls[3]?.init?.body as string)).toEqual({
      expectedRevision: 4,
      folderId: "f1",
    });
  });

  it("manages folders, the inbox and scheduled shares", async () => {
    const folder = { id: "f1", name: "Family", createdAt: 1 };
    const calls = stubFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.endsWith("/v1/folders") && init?.method !== "POST")
        return jsonResponse(200, { folders: [folder] });
      if (url.includes("/v1/inbox")) return jsonResponse(200, { letters: [] });
      if (url.includes("/v1/scheduled-shares")) return jsonResponse(200, { shares: [] });
      return jsonResponse(200, folder);
    });
    const library = createLiveLibraryService("https://api.test", auth);
    expect((await library.folders()).folders).toHaveLength(1);
    expect(await library.createFolder("Family")).toEqual(folder);
    await library.renameFolder("f1", "Kin");
    await library.deleteFolder("f1");
    const inbox = createLiveInboxService("https://api.test", auth);
    await inbox.list();
    await inbox.list("next");
    const scheduled = createLiveScheduledService("https://api.test", auth);
    await scheduled.list();
    await scheduled.cancel("l1");
    expect(calls.map((call) => `${call.init?.method ?? "GET"} ${call.url}`)).toEqual([
      "GET https://api.test/v1/folders",
      "POST https://api.test/v1/folders",
      "PATCH https://api.test/v1/folders/f1",
      "DELETE https://api.test/v1/folders/f1",
      "GET https://api.test/v1/inbox",
      "GET https://api.test/v1/inbox?cursor=next",
      "GET https://api.test/v1/scheduled-shares",
      "DELETE https://api.test/v1/scheduled-shares/l1",
    ]);
  });
});

describe("memory library", () => {
  it("needs a signed-in user and refuses unknown letters and folders", async () => {
    let user: { id: string; email: string } | null = null;
    const { library } = createMemoryLibrary({ currentUser: () => Promise.resolve(user) });
    await expect(library.folders()).rejects.toThrow("Sign in to continue.");
    user = { id: "dev-author", email: "a@x.co" };
    await expect(library.moveLetter("missing", null)).rejects.toThrow("no longer exists");
    await expect(library.moveLetter("letter-draft", "missing")).rejects.toThrow("no longer exists");
    await expect(library.renameFolder("missing", "x")).rejects.toThrow("no longer exists");
    await expect(library.deleteFolder("missing")).rejects.toThrow("no longer exists");
    await library.deleteFolder("folder-family");
    expect((await library.letters({ folderId: "none" })).letters.map((l) => l.id)).toContain(
      "letter-draft",
    );
  });
});
