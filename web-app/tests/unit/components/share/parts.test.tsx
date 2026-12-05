import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ShareResultView } from "../../../../src/components/share/ShareResultView";
import { WhenStep, WhoStep } from "../../../../src/components/share/steps";
import { createLiveLetterService } from "../../../../src/services/live/liveLetterService";
import { createLiveInboxService } from "../../../../src/services/live/liveLibraryService";
import { jsonResponse } from "../../support/render";

describe("share parts", () => {
  it("shows nothing without a result, and switches who and when back", async () => {
    const { container } = render(<ShareResultView result={undefined} scheduled={undefined} />);
    expect(container).toBeEmptyDOMElement();
    const who = vi.fn();
    render(<WhoStep who={{ kind: "anyone" }} current={undefined} onChange={who} />);
    await userEvent.click(screen.getByLabelText(/Someone by email/));
    expect(who).toHaveBeenCalledWith({ kind: "email", email: "" });
    const when = vi.fn();
    render(<WhenStep when={{ kind: "later", at: "" }} timeZone="UTC" onChange={when} />);
    await userEvent.click(screen.getByLabelText(/^Now/));
    expect(when).toHaveBeenCalledWith({ kind: "now" });
  });
});

describe("live share calls", () => {
  it("shares, schedules, reads public letters and unlocks", async () => {
    const calls: string[] = [];
    const letter = {
      id: "l1",
      accountId: "a",
      isAuthor: false,
      title: "",
      content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [] }] },
      fontFamily: "Caveat",
      revision: 0,
      createdTimestamp: 1,
      lastModifiedTimestamp: 1,
      share: { shareType: "URL", authorization: "PRIVATE", locked: false },
      imageUrls: {},
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? "GET"} ${url}`);
        if (url.endsWith("/share"))
          return Promise.resolve(
            jsonResponse(200, { url: "u", eventId: "e", share: letter.share }),
          );
        if (url.endsWith("/schedule"))
          return Promise.resolve(
            jsonResponse(200, {
              letterId: "l1",
              title: "",
              mode: "LINK",
              visibility: "PUBLIC",
              sendAt: "2026-12-24T09:00",
              timeZone: "UTC",
            }),
          );
        if (url.includes("/v1/public/letters/"))
          return Promise.resolve(
            jsonResponse(200, {
              id: "l1",
              title: "",
              authorName: "A",
              content: letter.content,
              fontFamily: "Caveat",
              imageUrls: {},
            }),
          );
        return Promise.resolve(jsonResponse(200, letter));
      }),
    );
    const auth = () => Promise.resolve({});
    const letters = createLiveLetterService("https://api", auth);
    await letters.share("l1", { mode: "LINK", visibility: "PUBLIC", notifyReceiver: false });
    await letters.schedule("l1", {
      mode: "LINK",
      visibility: "PUBLIC",
      notifyReceiver: false,
      sendAt: "2026-12-24T09:00",
      timeZone: "UTC",
    });
    await letters.readPublic("l1");
    await createLiveInboxService("https://api", auth).unlock("l1", "CODE");
    expect(calls).toEqual([
      "POST https://api/v1/letters/l1/share",
      "POST https://api/v1/letters/l1/schedule",
      "GET https://api/v1/public/letters/l1",
      "POST https://api/v1/inbox/unlock",
    ]);
    vi.unstubAllGlobals();
  });
});
