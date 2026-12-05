import { describe, expect, it, vi } from "vitest";
import { MAX_EDGE, PhotoError, preparePhoto, type PhotoTools } from "../../../src/letter/photos";

function tools(
  width: number,
  height: number,
  encoded = new Blob(["jpeg"], { type: "image/jpeg" }),
) {
  const draw = vi.fn();
  const encode = vi.fn(
    (
      _w: number,
      _h: number,
      paint: (c: CanvasRenderingContext2D, w: number, h: number) => void,
    ) => {
      paint({} as CanvasRenderingContext2D, 1, 1);
      return Promise.resolve(encoded);
    },
  );
  const set: PhotoTools = { decode: () => Promise.resolve({ width, height, draw }), encode };
  return { set, encode, draw };
}

describe("preparePhoto", () => {
  it("keeps a JPEG or PNG that already fits", async () => {
    const file = new Blob(["png"], { type: "image/png" });
    const { set, encode } = tools(800, 600);
    expect(await preparePhoto(file, set)).toBe(file);
    expect(encode).not.toHaveBeenCalled();
  });

  it("downscales the long edge to 2,048 pixels as JPEG", async () => {
    const { set, encode, draw } = tools(4096, 3072);
    const prepared = await preparePhoto(new Blob(["x"], { type: "image/jpeg" }), set);
    expect(prepared.type).toBe("image/jpeg");
    expect(encode).toHaveBeenCalledWith(MAX_EDGE, 1536, expect.any(Function));
    expect(draw).toHaveBeenCalled();
  });

  it("re-encodes other decodable formats, such as HEIC on Safari", async () => {
    const { set, encode } = tools(1000, 1000);
    await preparePhoto(new Blob(["heic"], { type: "image/heic" }), set);
    expect(encode).toHaveBeenCalledWith(1000, 1000, expect.any(Function));
  });

  it("explains formats the browser cannot read and photos that stay too large", async () => {
    await expect(
      preparePhoto(new Blob(["?"]), {
        decode: () => Promise.reject(new Error("no")),
        encode: vi.fn(),
      }),
    ).rejects.toBeInstanceOf(PhotoError);
    const huge = new Blob([new Uint8Array(11 * 1024 * 1024)], { type: "image/jpeg" });
    const { set } = tools(100, 100, huge);
    await expect(preparePhoto(new Blob(["x"], { type: "image/gif" }), set)).rejects.toThrow(
      "too large",
    );
  });
});
