import { createHash } from "node:crypto";
import type { ContactRequest } from "../../models/api/contactRequest";
import { SUPPORT_ADDRESS, type EmailSender } from "../email/emailSender";
import { HOUR, type RateLimiter } from "../rate/rateLimiter";

export const CONTACTS_PER_HOUR = 5;

export interface ContactServiceDeps {
  email: EmailSender;
  limiter: RateLimiter;
}

export interface ContactService {
  send(request: ContactRequest, sourceIp: string): Promise<void>;
}

/**
 * The contact form (docs/specs/03-backend.md section 2.12 rule 4): five messages
 * an hour per hashed source address; a filled honeypot is accepted and dropped.
 */
export function createContactService(deps: ContactServiceDeps): ContactService {
  return {
    async send(request, sourceIp) {
      if (request.website !== undefined && request.website.length > 0) return;
      const source = createHash("sha256").update(sourceIp).digest("hex").slice(0, 32);
      await deps.limiter.take(
        "CONTACT",
        source,
        CONTACTS_PER_HOUR,
        HOUR,
        "Too many messages. Try again in an hour.",
      );
      await deps.email.send({
        to: SUPPORT_ADDRESS,
        subject: `Contact from ${request.name}`,
        text: `From ${request.name} <${request.email}>\n\n${request.message}`,
        html: `<p>From ${escape(request.name)} &lt;${escape(request.email)}&gt;</p><p>${escape(request.message).replace(/\n/g, "<br>")}</p>`,
      });
    },
  };
}

const escape = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
