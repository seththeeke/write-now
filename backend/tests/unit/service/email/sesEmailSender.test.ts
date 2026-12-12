import { SESv2Client } from "@aws-sdk/client-sesv2";
import { describe, expect, it, vi } from "vitest";
import { createSesEmailSender, fromAddress } from "../../../../src/service/email/sesEmailSender";

function sender() {
  const client = new SESv2Client({
    region: "us-east-1",
    credentials: { accessKeyId: "a", secretAccessKey: "b" },
  });
  const send = vi.spyOn(client, "send").mockImplementation(() => Promise.resolve({}) as never);
  const input = (call: number) => (send.mock.calls[call]?.[0] as { input: unknown }).input;
  return { ses: createSesEmailSender(client), input };
}

describe("SES email sender", () => {
  it("quotes or encodes a display name and drops line breaks", () => {
    expect(fromAddress(undefined)).toBe("noreply@writenow.social");
    expect(fromAddress(" \r\n")).toBe("noreply@writenow.social");
    expect(fromAddress('Jo "J" \\ Doe\r\nBcc: x')).toBe(
      '"Jo \\"J\\" \\\\ Doe Bcc: x" <noreply@writenow.social>',
    );
    expect(fromAddress("Zoë")).toBe(
      `=?UTF-8?B?${Buffer.from("Zoë").toString("base64")}?= <noreply@writenow.social>`,
    );
  });

  it("sends a plain email from noreply with replies to support", async () => {
    const { ses, input } = sender();
    await ses.send({ to: "a@x.co", subject: "S", html: "<p>H</p>", text: "T" });
    expect(input(0)).toEqual({
      FromEmailAddress: "noreply@writenow.social",
      ReplyToAddresses: ["support@writenow.social"],
      Destination: { ToAddresses: ["a@x.co"] },
      Content: {
        Simple: {
          Subject: { Data: "S", Charset: "UTF-8" },
          Body: {
            Html: { Data: "<p>H</p>", Charset: "UTF-8" },
            Text: { Data: "T", Charset: "UTF-8" },
          },
        },
      },
    });
  });

  it("sends the display name, reply-to, headers and attachments", async () => {
    const { ses, input } = sender();
    await ses.send({
      to: "a@x.co",
      subject: "S",
      html: "",
      text: "",
      fromName: "Jane via WriteNow Support",
      replyTo: "jane@example.com",
      headers: { "X-WriteNow-Forwarded": "support" },
      attachments: [
        {
          filename: "a.png",
          contentType: "image/png",
          content: Buffer.from("p"),
          contentId: "c1",
          inline: true,
        },
        {
          filename: "b.pdf",
          contentType: "application/pdf",
          content: Buffer.from("d"),
          inline: false,
        },
      ],
    });
    expect(input(0)).toMatchObject({
      FromEmailAddress: '"Jane via WriteNow Support" <noreply@writenow.social>',
      ReplyToAddresses: ["jane@example.com"],
      Content: {
        Simple: {
          Headers: [{ Name: "X-WriteNow-Forwarded", Value: "support" }],
          Attachments: [
            {
              RawContent: Buffer.from("p"),
              FileName: "a.png",
              ContentType: "image/png",
              ContentDisposition: "INLINE",
              ContentId: "c1",
            },
            {
              RawContent: Buffer.from("d"),
              FileName: "b.pdf",
              ContentType: "application/pdf",
              ContentDisposition: "ATTACHMENT",
            },
          ],
        },
      },
    });
    await ses.send({ to: "a@x.co", subject: "S", html: "", text: "", attachments: [] });
    expect(input(1)).not.toHaveProperty("Content.Simple.Attachments");
  });
});
