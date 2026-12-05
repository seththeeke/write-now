import type { LetterOpenedEvent, LetterSharedEvent } from "../../../../models/events";
import { render, type Rendered } from "./layout";

const titled = (title: string): string => (title.length > 0 ? `"${title}"` : "your letter");

/** The author's confirmation of a share, with the link, the code or the QR image. */
export function shareConfirmation(event: LetterSharedEvent, siteUrl: string): Rendered {
  const name = titled(event.title);
  const to = event.receiverEmail === undefined ? "" : ` with ${event.receiverEmail}`;
  switch (event.mode) {
    case "SECRET_CODE":
      return render(
        {
          subject: `You sealed ${name}`,
          paragraphs: [
            `You shared ${name}${to}, sealed with a code. Send them this code so they can open it:`,
          ],
          ...(event.letterCode === undefined ? {} : { highlight: event.letterCode }),
          action: { label: "View your letter", url: event.url },
        },
        siteUrl,
      );
    case "QR_CODE":
      return render(
        {
          subject: `Your QR code for ${name}`,
          paragraphs: [
            `Here is the QR code for ${name}${to}. Print it or show it, and a scan opens the letter.`,
          ],
          ...(event.qrUrl === undefined
            ? {}
            : { image: { url: event.qrUrl, alt: `QR code for ${name}` } }),
          action: { label: "View your letter", url: event.url },
        },
        siteUrl,
      );
    case "LINK":
      return render(
        {
          subject: `You shared ${name}`,
          paragraphs: [
            `You shared ${name}${to}. Anyone you give this link to ${event.visibility === "PUBLIC" ? "can read it" : "and who signs in as the recipient can read it"}.`,
          ],
          action: { label: "View your letter", url: event.url },
        },
        siteUrl,
      );
  }
}

/** The recipient's notice that a letter is waiting; a sealed letter's code comes from its author. */
export function letterReceived(
  event: LetterSharedEvent,
  authorName: string,
  siteUrl: string,
): Rendered {
  return render(
    {
      subject: `${authorName} wrote you a letter`,
      paragraphs: [
        `${authorName} wrote you a letter on WriteNow.`,
        ...(event.mode === "SECRET_CODE"
          ? ["It is sealed with a code. Ask them for it to open the letter."]
          : []),
      ],
      action: { label: "Read your letter", url: event.url },
    },
    siteUrl,
  );
}

/** The author's notice that a recipient opened a letter. */
export function letterOpened(event: LetterOpenedEvent, siteUrl: string): Rendered {
  return render(
    {
      subject: `${event.readerName} opened ${titled(event.title)}`,
      paragraphs: [`${event.readerName} just opened ${titled(event.title)}.`],
      action: { label: "Go to your letters", url: `${siteUrl}/library` },
    },
    siteUrl,
  );
}

/** Support's notice of a report to review. */
export function reportFiled(
  reportId: string,
  letterId: string,
  reason: string,
  details: string,
  siteUrl: string,
): Rendered {
  return render(
    {
      subject: `New report: ${reason}`,
      paragraphs: [
        `Report ${reportId} on letter ${letterId}: ${reason}.`,
        ...(details.length > 0 ? [details] : []),
      ],
      action: { label: "Review reports", url: `${siteUrl}/admin/reports` },
    },
    siteUrl,
  );
}

/** A migrated user's welcome to the new WriteNow. */
export function accountMigrated(siteUrl: string): Rendered {
  return render(
    {
      subject: "WriteNow has a new home",
      paragraphs: [
        "WriteNow has moved to a new home, and your letters came with it.",
        "To sign in, choose a new password: select Forgot password on the sign-in page and enter your email.",
      ],
      action: { label: "Choose a new password", url: `${siteUrl}/forgot-password` },
    },
    siteUrl,
  );
}
