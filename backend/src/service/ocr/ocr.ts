/** A line of text found in an image, with its place on the page as fractions of the page height. */
export interface OcrLine {
  text: string;
  /** 0 to 100. */
  confidence: number;
  top: number;
  height: number;
}

/**
 * The OCR capability (docs/specs/03-backend.md section 6): Textract in the stages,
 * macOS Vision through a Swift helper locally, and fixed text in tests.
 */
export interface Ocr {
  detect(image: Buffer): Promise<OcrLine[]>;
  status(): Promise<{ available: boolean; detail: string }>;
}

/** The fake's text: a greeting, a gap, and a two-line paragraph, whatever the image. */
export const FAKE_OCR_LINES: readonly OcrLine[] = [
  { text: "Dear Ada,", confidence: 98, top: 0.1, height: 0.04 },
  { text: "Thank you for the letter.", confidence: 90, top: 0.22, height: 0.04 },
  { text: "It made my week.", confidence: 86, top: 0.265, height: 0.04 },
];

export function createFakeOcr(lines: readonly OcrLine[] = FAKE_OCR_LINES): Ocr {
  return {
    detect: () => Promise.resolve(lines.map((line) => ({ ...line }))),
    status: () => Promise.resolve({ available: true, detail: "Fixed text for every image." }),
  };
}
