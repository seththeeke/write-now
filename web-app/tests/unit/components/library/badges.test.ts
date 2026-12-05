import { describe, expect, it } from "vitest";
import {
  formatSendAt,
  isDraft,
  relativeTime,
  shareBadge,
  zonedInstant,
} from "../../../../src/components/library/badges";

const base = { authorization: "PRIVATE", locked: false } as const;

describe("shareBadge", () => {
  it("names every share type, legacy ones included", () => {
    expect(shareBadge({ ...base, shareType: "DRAFT" })).toEqual({
      label: "Draft",
      tone: "neutral",
    });
    expect(shareBadge({ ...base, shareType: "SECRET_KEY", sentTimestamp: 1 }).label).toBe(
      "Sealed with code",
    );
    expect(shareBadge({ ...base, shareType: "URL", sentTimestamp: 1 }).label).toBe(
      "Shared by link",
    );
    expect(shareBadge({ ...base, shareType: "IMPORT" }).label).toBe("Draft");
    expect(isDraft({ ...base, shareType: "QR_CODE", sentTimestamp: 1 })).toBe(false);
  });

  it("prefers a pending scheduled share", () => {
    expect(
      shareBadge(
        { ...base, shareType: "DRAFT" },
        {
          letterId: "l",
          title: "",
          mode: "LINK",
          visibility: "PRIVATE",
          sendAt: "2026-12-24T09:00",
          timeZone: "UTC",
        },
      ).tone,
    ).toBe("scheduled");
  });
});

describe("times", () => {
  it("reads a local time in a zone as the right instant", () => {
    expect(zonedInstant("2026-12-24T09:00", "America/Chicago").toISOString()).toBe(
      "2026-12-24T15:00:00.000Z",
    );
    expect(zonedInstant("2026-07-01T09:00", "Europe/Paris").toISOString()).toBe(
      "2026-07-01T07:00:00.000Z",
    );
    expect(
      formatSendAt(
        {
          letterId: "l",
          title: "",
          mode: "LINK",
          visibility: "PRIVATE",
          sendAt: "2026-12-24T09:00",
          timeZone: "America/Chicago",
        },
        "UTC",
      ),
    ).toMatch(/3:00/);
  });

  it("describes recent times relatively and older ones by date", () => {
    const now = Date.UTC(2026, 11, 5);
    expect(relativeTime(now - 5 * 60_000, now)).toMatch(/minute/);
    expect(relativeTime(now - 3 * 3_600_000, now)).toMatch(/hour/);
    expect(relativeTime(now - 3 * 86_400_000, now)).toMatch(/day/);
    expect(relativeTime(now - 90 * 86_400_000, now)).toMatch(/2026/);
    expect(relativeTime(Date.now())).toBeTruthy();
  });
});
