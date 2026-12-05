import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import type { Ocr } from "../service/ocr/ocr";

const run = promisify(execFile);

/** Where `npm run setup:ocr` builds the helper. */
export const VISION_HELPER = join(import.meta.dirname, "../../.local/bin/ocr-vision");

const HelperOutputSchema = z.array(
  z.object({ text: z.string(), confidence: z.number(), top: z.number(), height: z.number() }),
);

/** OCR on a developer's Mac through macOS Vision (docs/specs/03-backend.md section 6). */
export function createVisionOcr(helper = VISION_HELPER, exec: typeof run = run): Ocr {
  return {
    async detect(image) {
      const directory = await mkdtemp(join(tmpdir(), "writenow-ocr-"));
      try {
        const file = join(directory, "photo");
        await writeFile(file, image);
        const { stdout } = await exec(helper, [file]);
        return HelperOutputSchema.parse(JSON.parse(stdout)).map((line) => ({
          ...line,
          confidence: line.confidence * 100,
        }));
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
    status: () =>
      Promise.resolve(
        existsSync(helper)
          ? { available: true, detail: "macOS Vision through .local/bin/ocr-vision." }
          : {
              available: false,
              detail: "Run npm run setup:ocr on a Mac to build the Vision helper.",
            },
      ),
  };
}
