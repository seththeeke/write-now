import type { SNSEvent } from "aws-lambda";
import { describe, expect, it, vi } from "vitest";
import {
  createSupportMailHandler,
  deployedSupportMailHandler,
  handler,
  inboundMail,
} from "../../../../src/controller/sns/supportMail/handler";
import { memoryLogger } from "../../../support/events";

const event = (...notifications: unknown[]): SNSEvent =>
  ({
    Records: notifications.map((notification) => ({
      Sns: { Message: JSON.stringify(notification) },
    })),
  }) as unknown as SNSEvent;

describe("supportMail controller", () => {
  it("reads the Base64 content, or none for a stored message", () => {
    expect(
      inboundMail(
        event(
          { notificationType: "Received", mail: { messageId: "a" }, content: "aGk=" },
          { notificationType: "Received", mail: { messageId: "b" } },
        ),
      ),
    ).toEqual([{ messageId: "a", content: Buffer.from("hi") }, { messageId: "b" }]);
  });

  it("rejects payloads that are not SES receipts", () => {
    expect(() => inboundMail({ Records: [] })).toThrow();
    expect(() =>
      inboundMail(event({ notificationType: "Bounce", mail: { messageId: "a" } })),
    ).toThrow();
    expect(() => inboundMail(event({ notificationType: "Received", mail: {} }))).toThrow();
  });

  it("forwards each message and fails the invocation on an error", async () => {
    const forward = vi.fn(() => Promise.resolve("forwarded" as const));
    const { log, entries } = memoryLogger();
    const handle = createSupportMailHandler({ forward }, log);
    await handle(event({ notificationType: "Received", mail: { messageId: "a" } }));
    expect(forward).toHaveBeenCalledWith({ messageId: "a" });
    forward.mockRejectedValueOnce(new Error("SES down"));
    await expect(
      handle(event({ notificationType: "Received", mail: { messageId: "b" } })),
    ).rejects.toThrow("SES down");
    expect(entries().find((entry) => entry["message"] === "support mail failed")).toMatchObject({
      messageId: "b",
    });
  });

  it("builds the deployed handler once from its environment", () => {
    expect(() => deployedSupportMailHandler({})).toThrow("SUPPORT_MAIL_BUCKET is not set.");
    expect(() => deployedSupportMailHandler({ SUPPORT_MAIL_BUCKET: "b" })).toThrow(
      "SUPPORT_FORWARD_TO is not set.",
    );
    const env = { SUPPORT_MAIL_BUCKET: "b", SUPPORT_FORWARD_TO: "o@example.com" };
    const first = deployedSupportMailHandler(env);
    expect(deployedSupportMailHandler({})).toBe(first);
  });

  it("parses the Lambda event through the cached handler before any AWS call", async () => {
    await expect(handler({ Records: [] })).rejects.toThrow();
  });
});
