import { describe, expect, it } from "vitest";
import { LetterContentSchema } from "../../../../src/models/api/letterContent";
import {
  contentFromBody,
  contentOf,
  plainText,
  previewOf,
  stationeryKeyOf,
} from "../../../../src/service/letter/legacyContent";

describe("legacy content", () => {
  it("makes one paragraph per blank-line block, keeping line breaks inside it", () => {
    const content = contentFromBody("Dear friend,\r\n\r\nLine one\nLine two\n\n\n\nYours");
    expect(
      content.blocks.map((block) =>
        block.type === "paragraph" ? block.runs.map((run) => run.text).join("") : "",
      ),
    ).toEqual(["Dear friend,", "Line one\nLine two", "Yours"]);
    expect(LetterContentSchema.safeParse(content).success).toBe(true);
  });

  it("splits text longer than a run allows, and keeps one empty paragraph for an empty body", () => {
    const long = contentFromBody("x".repeat(12000));
    expect(
      long.blocks[0]?.type === "paragraph" ? long.blocks[0].runs.map((run) => run.text.length) : [],
    ).toEqual([5000, 5000, 2000]);
    expect(contentFromBody("  \n\n ")).toEqual({
      version: 1,
      blocks: [{ type: "paragraph", align: "LEFT", runs: [] }],
    });
    expect(contentOf({})).toEqual(contentFromBody(""));
  });

  it("previews stored preview, content text, or legacy body", () => {
    const content = contentFromBody("A\n\nB");
    expect(plainText(content)).toBe("A\n\nB");
    expect(previewOf({ preview: "P", body: "x" })).toBe("P");
    expect(previewOf({ content })).toBe("A\n\nB");
    expect(previewOf({ body: "y".repeat(300) })).toHaveLength(200);
    expect(previewOf({})).toBe("");
    expect(contentOf({ content, body: "ignored" })).toBe(content);
  });

  it("reads the stationery key from a legacy stationaryId URL", () => {
    expect(stationeryKeyOf({ stationeryKey: "a/b.png", stationaryId: "x" })).toBe("a/b.png");
    expect(
      stationeryKeyOf({
        stationaryId:
          "https://stationary-bucket.s3.amazonaws.com/stationary/for-lexie/spot%20it.png?v=1",
      }),
    ).toBe("for-lexie/spot it.png");
    expect(stationeryKeyOf({ stationaryId: "https://elsewhere/x.png" })).toBeUndefined();
    expect(stationeryKeyOf({})).toBeUndefined();
  });
});
