import { describe, expect, it } from "vitest";
import { createInMemoryRateDao } from "../../../../src/dao/rate/inMemoryRateDao";
import {
  createContactService,
  CONTACTS_PER_HOUR,
} from "../../../../src/service/contact/contactService";
import {
  createRecordingEmailSender,
  SUPPORT_ADDRESS,
} from "../../../../src/service/email/emailSender";
import { createRateLimiter } from "../../../../src/service/rate/rateLimiter";

const build = () => {
  const email = createRecordingEmailSender();
  const contact = createContactService({
    email,
    limiter: createRateLimiter(createInMemoryRateDao(), () => 0),
  });
  return { email, contact };
};
const request = { name: "Ada <A>", email: "ada@example.test", message: "Hello\nthere & more" };

describe("contact service", () => {
  it("emails support with the sender, escaping the HTML", async () => {
    const { email, contact } = build();
    await contact.send(request, "203.0.113.9");
    expect(email.sent[0]).toMatchObject({ to: SUPPORT_ADDRESS, subject: "Contact from Ada <A>" });
    expect(email.sent[0]?.html).toContain("Ada &lt;A&gt;");
    expect(email.sent[0]?.html).toContain("Hello<br>there &amp; more");
  });

  it("drops a filled honeypot and keeps an empty one", async () => {
    const { email, contact } = build();
    await contact.send({ ...request, website: "spam.example" }, "1.1.1.1");
    expect(email.sent).toHaveLength(0);
    await contact.send({ ...request, website: "" }, "1.1.1.1");
    expect(email.sent).toHaveLength(1);
  });

  it("limits each source address per hour", async () => {
    const { contact } = build();
    for (let sent = 0; sent < CONTACTS_PER_HOUR; sent += 1) await contact.send(request, "1.1.1.1");
    await expect(contact.send(request, "1.1.1.1")).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await contact.send(request, "2.2.2.2");
  });
});
