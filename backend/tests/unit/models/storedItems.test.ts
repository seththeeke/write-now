import { describe, expect, it } from "vitest";
import { AccountSchema } from "../../../src/models/account";
import { LetterItemSchema } from "../../../src/models/letter";
import { toMillis } from "../../../src/models/timestamps";

describe("stored items", () => {
  it("read timestamps stored as numbers, digit strings and dates", () => {
    expect(toMillis(5)).toBe(5);
    expect(toMillis("1650000000000")).toBe(1650000000000);
    expect(toMillis("2022-04-15T00:00:00.000Z")).toBe(Date.parse("2022-04-15T00:00:00.000Z"));
    expect(toMillis("garbage")).toBe(0);
    expect(toMillis(undefined)).toBe(0);
  });

  it("load every legacy account shape", () => {
    const account = AccountSchema.parse({
      id: "a",
      username: "Ada",
      email: " Ada@Example.com ",
      membershipType: "FREE",
      createdTimestamp: "1650000000000",
      authenticationReferenceId: "s",
    });
    expect(account).toMatchObject({ email: "ada@example.com", createdTimestamp: 1650000000000 });
    expect(account.emailPreferences).toBeUndefined();
    expect(AccountSchema.parse({ id: "b", username: 7, createdTimestamp: 1 })).toMatchObject({
      username: "",
      membershipType: "FREE",
    });
  });

  it("load every legacy letter shape, including function text in notifyReceiver", () => {
    const base = {
      id: "l",
      accountId: "a",
      authorizationReferenceId: "s",
      title: "T",
      body: "B",
      fontFamily: "Snell Roundhand, cursive",
      stationaryId: "https://x/stationary/a.png",
      type: "DOCUMENT",
      createdTimestamp: 1,
      lastModifiedTimestamp: 2,
    };
    expect(
      LetterItemSchema.parse({ ...base, authorization: "PUBLIC", notifyReceiver: "true" })
        .notifyReceiver,
    ).toBe(true);
    expect(
      LetterItemSchema.parse({ ...base, notifyReceiver: "function () { [native code] }" })
        .notifyReceiver,
    ).toBe(false);
    expect(
      LetterItemSchema.parse({ ...base, notifyReceiver: true, authorization: "ODD" }),
    ).toMatchObject({ notifyReceiver: true, authorization: "PRIVATE", revision: 0 });
    expect(
      LetterItemSchema.parse({
        ...base,
        receiverEmail: "B@X.COM",
        shareType: "SECRET_KEY",
        letterCode: "a1b2c",
        lockStatus: "LOCKED",
        sentTimestamp: 3,
      }).receiverEmail,
    ).toBe("b@x.com");
    expect(
      LetterItemSchema.parse({ ...base, content: { version: 9 }, revision: -1, title: 5 }),
    ).toMatchObject({ content: undefined, revision: 0, title: "" });
  });
});
