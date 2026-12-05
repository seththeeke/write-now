import { describe, expect, it } from "vitest";
import { FolderListResponseSchema } from "../../../../src/models/api/folderList";
import { FolderRequestSchema } from "../../../../src/models/api/folderRequest";
import { InboxResponseSchema } from "../../../../src/models/api/inbox";
import { ScheduledShareListResponseSchema } from "../../../../src/models/api/scheduledShareList";

/* Contracts the web app builds against before legs BE-6, BE-10 and BE-11 serve them. */
describe("library contracts", () => {
  it("parse folders, inbox items and scheduled shares", () => {
    expect(
      FolderListResponseSchema.parse({ folders: [{ id: "f1", name: "Family", createdAt: 1 }] })
        .folders,
    ).toHaveLength(1);
    expect(FolderRequestSchema.parse({ name: "  Work " })).toEqual({ name: "Work" });
    expect(FolderRequestSchema.safeParse({ name: "" }).success).toBe(false);
    expect(
      InboxResponseSchema.parse({
        letters: [
          {
            id: "l1",
            title: "Hi",
            authorAccountId: "a1",
            authorName: "Ada",
            fontFamily: "Caveat",
            sentTimestamp: 2,
            locked: true,
          },
        ],
      }).letters[0]?.preview,
    ).toBeUndefined();
    expect(
      ScheduledShareListResponseSchema.parse({
        shares: [
          {
            letterId: "l1",
            title: "Hi",
            mode: "LINK",
            visibility: "PRIVATE",
            receiverEmail: "b@x.co",
            sendAt: "2026-12-24T09:00",
            timeZone: "America/Chicago",
          },
        ],
      }).shares,
    ).toHaveLength(1);
  });
});
