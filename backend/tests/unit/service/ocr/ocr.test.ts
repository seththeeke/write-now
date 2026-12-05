import { DetectDocumentTextCommand, TextractClient } from "@aws-sdk/client-textract";
import { mockClient } from "aws-sdk-client-mock";
import { describe, expect, it, vi } from "vitest";
import { createVisionOcr, VISION_HELPER } from "../../../../src/local/visionOcr";
import { createFakeOcr } from "../../../../src/service/ocr/ocr";
import { createTextractOcr } from "../../../../src/service/ocr/textractOcr";

describe("OCR implementations", () => {
  it("Textract keeps the lines with their places and confidence", async () => {
    const textract = mockClient(TextractClient);
    textract
      .on(DetectDocumentTextCommand)
      .resolvesOnce({
        Blocks: [
          { BlockType: "PAGE" },
          {
            BlockType: "LINE",
            Text: "Hello",
            Confidence: 99,
            Geometry: { BoundingBox: { Top: 0.1, Height: 0.05 } },
          },
          { BlockType: "LINE", Text: "" },
          { BlockType: "LINE", Text: "Bare" },
          { BlockType: "WORD", Text: "Hello" },
        ],
      })
      .resolves({});
    const ocr = createTextractOcr(() => new TextractClient({}));
    expect(await ocr.detect(Buffer.from("png"))).toEqual([
      { text: "Hello", confidence: 99, top: 0.1, height: 0.05 },
      { text: "Bare", confidence: 0, top: 0, height: 0 },
    ]);
    expect(await ocr.detect(Buffer.from("png"))).toEqual([]);
    expect(
      textract.commandCalls(DetectDocumentTextCommand)[0]?.args[0].input.Document?.Bytes,
    ).toEqual(Buffer.from("png"));
    expect((await ocr.status()).available).toBe(true);
    /* The mock replaces every client's send, so the default client is safe to call here. */
    expect(await createTextractOcr().detect(Buffer.from("png"))).toEqual([]);
  });

  it("Vision runs the helper on a temporary copy and scales its confidence", async () => {
    const exec = vi.fn(() =>
      Promise.resolve({
        stdout: JSON.stringify([{ text: "Hi", confidence: 0.5, top: 0.2, height: 0.1 }]),
        stderr: "",
      }),
    );
    const ocr = createVisionOcr("/missing/ocr-vision", exec as never);
    expect(await ocr.detect(Buffer.from("png"))).toEqual([
      { text: "Hi", confidence: 50, top: 0.2, height: 0.1 },
    ]);
    expect(exec).toHaveBeenCalledWith("/missing/ocr-vision", [
      expect.stringContaining("writenow-ocr-"),
    ]);
    expect(await ocr.status()).toMatchObject({ available: false });
    expect(VISION_HELPER).toMatch(/\.local\/bin\/ocr-vision$/);
    const present = createVisionOcr(import.meta.filename);
    expect(await present.status()).toMatchObject({ available: true });
  });

  it("the fake returns its fixed text", async () => {
    const ocr = createFakeOcr();
    expect(await ocr.detect(Buffer.alloc(0))).toHaveLength(3);
    expect((await ocr.status()).detail).toContain("Fixed");
  });
});
