/** The shared frame of every email: the WriteNow brand, one message, one action and the preferences link. */

const PRIMARY = "#0e67b4";
const PAPER = "#f7f3e8";
const INK = "#1b2430";

export const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export interface Rendered {
  subject: string;
  html: string;
  text: string;
}

export interface Message {
  subject: string;
  /** Paragraphs of plain text, escaped for HTML. */
  paragraphs: string[];
  /** A highlighted value, such as a secret code. */
  highlight?: string;
  action: { label: string; url: string };
  image?: { url: string; alt: string };
}

/** Renders a message as HTML and text, with the email preferences link at the foot. */
export function render(message: Message, siteUrl: string): Rendered {
  const preferences = `${siteUrl}/account`;
  const html = [
    `<div style="background:${PAPER};padding:24px;font-family:Georgia,serif;color:${INK}">`,
    `<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">`,
    `<p style="margin:0 0 24px;font-size:24px;font-weight:bold;letter-spacing:2px;color:${PRIMARY}">WRITENOW</p>`,
    ...message.paragraphs.map(
      (paragraph) => `<p style="font-size:16px;line-height:1.5">${escapeHtml(paragraph)}</p>`,
    ),
    message.highlight === undefined
      ? ""
      : `<p style="font-size:28px;font-family:monospace;letter-spacing:4px;text-align:center;margin:24px 0">${escapeHtml(message.highlight)}</p>`,
    message.image === undefined
      ? ""
      : `<p style="text-align:center"><img src="${escapeHtml(message.image.url)}" alt="${escapeHtml(message.image.alt)}" width="200" height="200"></p>`,
    `<p style="text-align:center;margin:32px 0"><a href="${escapeHtml(message.action.url)}" style="background:${PRIMARY};color:#ffffff;padding:12px 24px;border-radius:999px;text-decoration:none;font-family:sans-serif">${escapeHtml(message.action.label)}</a></p>`,
    `<p style="font-size:12px;color:#5a6270;margin-top:32px">You receive this email from WriteNow. <a href="${escapeHtml(preferences)}" style="color:${PRIMARY}">Change your email preferences</a>.</p>`,
    "</div></div>",
  ].join("");
  const text = [
    ...message.paragraphs,
    ...(message.highlight === undefined ? [] : [message.highlight]),
    `${message.action.label}: ${message.action.url}`,
    `Change your email preferences: ${preferences}`,
  ].join("\n\n");
  return { subject: message.subject, html, text };
}
