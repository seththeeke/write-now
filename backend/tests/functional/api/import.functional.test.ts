import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";
import { importSuite } from "../../support/suites/importSuite";
import { PIXEL } from "../../support/suites/uploadsSuite";

const client = () => apiClient(inject("apiUrl"));
/* The demo set's Premium writer; the `ci` preset's fake OCR reads the same text from any image. */
const premium = { "x-dev-caller": "USER:dev-premium:premium@writenow.test" };

describe("photo import on the local server", () => {
  it("loads the demo accounts", async () => {
    expect((await client().request("POST", "/local/seed", { body: { set: "demo" } })).status).toBe(
      200,
    );
  });
  importSuite(
    () => Promise.resolve({ client: client(), headers: premium, email: "premium@writenow.test" }),
    PIXEL,
    /Dear Ada,\n*Thank you/,
  );

  it("needs Premium", async () => {
    const free = { "x-dev-caller": "USER:dev-author:author@writenow.test" };
    const reply = await client().request("POST", "/v1/letters/import", {
      headers: free,
      body: { uploadId: "u", title: "x" },
    });
    expect(reply).toMatchObject({ status: 402, body: { error: { code: "PREMIUM_REQUIRED" } } });
  });
});
