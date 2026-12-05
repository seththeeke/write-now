import { DetectDocumentTextCommand, TextractClient } from "@aws-sdk/client-textract";
import type { Ocr } from "./ocr";

let shared: TextractClient | undefined;
const defaultClient = (): TextractClient => (shared ??= new TextractClient({}));

/** OCR through Textract `DetectDocumentText` (docs/specs/03-backend.md section 2.11 rule 4). */
export function createTextractOcr(client: () => Pick<TextractClient, "send"> = defaultClient): Ocr {
  return {
    async detect(image) {
      const result = await client().send(
        new DetectDocumentTextCommand({ Document: { Bytes: image } }),
      );
      return (result.Blocks ?? []).flatMap((block) => {
        const text = block.Text ?? "";
        if (block.BlockType !== "LINE" || text.length === 0) return [];
        const box = block.Geometry?.BoundingBox;
        return [
          { text, confidence: block.Confidence ?? 0, top: box?.Top ?? 0, height: box?.Height ?? 0 },
        ];
      });
    },
    status: () => Promise.resolve({ available: true, detail: "Textract DetectDocumentText." }),
  };
}
