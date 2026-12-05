import type { Capabilities } from "./settings";
import type { Storage } from "./storage";
import { createVisionOcr } from "./visionOcr";
import type { BlobStore } from "../service/blobs/blobStore";
import { createImportService, type ImportService } from "../service/importing/importService";
import type { LetterService } from "../service/letter/letterService";
import { createFakeOcr, type Ocr } from "../service/ocr/ocr";
import { createTextractOcr } from "../service/ocr/textractOcr";

const OCR: Record<Capabilities["ocr"], { build: () => Ocr; detail: string }> = {
  vision: {
    build: () => createVisionOcr(),
    detail: "macOS Vision; npm run setup:ocr builds its helper.",
  },
  textract: { build: () => createTextractOcr(), detail: "Textract with the project profile." },
  fake: { build: () => createFakeOcr(), detail: "Fixed text for every photo." },
};

/** Photo import on the local server, with the preset's OCR. */
export function createImportProviders(deps: {
  choice: Capabilities["ocr"];
  storage: Storage;
  blobs: BlobStore;
  letters: LetterService;
}): { imports: ImportService; detail: string } {
  const ocr = OCR[deps.choice];
  return {
    imports: createImportService({
      uploads: deps.storage.uploads,
      blobs: deps.blobs,
      ocr: ocr.build(),
      letters: deps.letters,
    }),
    detail: ocr.detail,
  };
}
