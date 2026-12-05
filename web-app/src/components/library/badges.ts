import type { ScheduledShare, ShareState } from "../../models/library";

export interface ShareBadge {
  label: string;
  tone: "neutral" | "shared" | "sealed" | "scheduled";
}

/**
 * The badge a library card shows (docs/specs/04-web-app.md section 2.7): a pending
 * scheduled share wins, then the share type, legacy values included. A sealed
 * letter shows its code to its author (issue #101).
 */
export function shareBadge(share: ShareState, scheduled?: ScheduledShare): ShareBadge {
  if (scheduled !== undefined) {
    return { label: `Scheduled for ${formatSendAt(scheduled)}`, tone: "scheduled" };
  }
  switch (share.shareType) {
    case "DRAFT":
      return { label: "Draft", tone: "neutral" };
    case "SECRET_CODE":
    case "SECRET_KEY":
      return {
        label:
          share.letterCode === undefined
            ? "Sealed with code"
            : `Sealed with code ${share.letterCode}`,
        tone: "sealed",
      };
    case "QR_CODE":
      return { label: "QR code", tone: "shared" };
    default:
      return share.sentTimestamp === undefined
        ? { label: "Draft", tone: "neutral" }
        : { label: "Shared by link", tone: "shared" };
  }
}

export const isDraft = (share: ShareState): boolean => shareBadge(share).tone === "neutral";

/**
 * The instant a local date and time in an IANA zone names: the zone's offset at
 * that moment is read back through Intl and applied, which is exact outside the
 * hour a clock change repeats or skips.
 */
export function zonedInstant(local: string, timeZone: string): Date {
  const asUtc = new Date(`${local}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(asUtc)
      .map((part) => [part.type, part.value]),
  );
  const shown = Date.UTC(
    Number(parts["year"]),
    Number(parts["month"]) - 1,
    Number(parts["day"]),
    Number(parts["hour"]),
    Number(parts["minute"]),
    Number(parts["second"]),
  );
  return new Date(asUtc.getTime() - (shown - asUtc.getTime()));
}

/** A scheduled share's send time in the reader's own time zone. */
export const formatSendAt = (share: ScheduledShare, timeZone?: string): string =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(zonedInstant(share.sendAt, share.timeZone));

/** "Edited 3 days ago" style times for cards. */
export function relativeTime(timestamp: number, now: number = Date.now()): string {
  const minutes = Math.round((timestamp - now) / 60_000);
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return format.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return format.format(days, "day");
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(timestamp);
}
