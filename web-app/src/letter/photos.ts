/**
 * Photos before upload (docs/specs/04-web-app.md section 2.5 rule 7): decoded by
 * the browser, which reads HEIC where the platform can (Safari; iOS also hands
 * pages JPEG), downscaled to 2,048 pixels on the long edge, and sent as JPEG
 * unless a JPEG or PNG already fits.
 */

export const MAX_EDGE = 2048;
export const MAX_BYTES = 10 * 1024 * 1024;

export class PhotoError extends Error {
  override readonly name = "PhotoError";
}

export interface Decoded {
  width: number;
  height: number;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
}

export interface PhotoTools {
  decode: (file: Blob) => Promise<Decoded>;
  encode: (width: number, height: number, draw: Decoded["draw"]) => Promise<Blob>;
}

export const browserTools: PhotoTools = {
  async decode(file) {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (context, width, height) => {
        context.drawImage(bitmap, 0, 0, width, height);
      },
    };
  },
  encode: (width, height, draw) =>
    new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (context === null) {
        reject(new PhotoError("This browser cannot prepare photos."));
        return;
      }
      draw(context, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob === null) reject(new PhotoError("This browser cannot prepare photos."));
          else resolve(blob);
        },
        "image/jpeg",
        0.9,
      );
    }),
};

export async function preparePhoto(file: Blob, tools: PhotoTools = browserTools): Promise<Blob> {
  let decoded: Decoded;
  try {
    decoded = await tools.decode(file);
  } catch {
    throw new PhotoError(
      "This photo's format cannot be read here. Save it as a JPEG or PNG and try again.",
    );
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(decoded.width, decoded.height));
  const ready =
    scale === 1 &&
    (file.type === "image/jpeg" || file.type === "image/png") &&
    file.size <= MAX_BYTES;
  const prepared = ready
    ? file
    : await tools.encode(
        Math.round(decoded.width * scale),
        Math.round(decoded.height * scale),
        decoded.draw,
      );
  if (prepared.size > MAX_BYTES)
    throw new PhotoError("This photo is too large. Photos are at most 10 MB.");
  return prepared;
}
