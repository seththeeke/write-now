import { describe, expect, it } from "vitest";
import { parseMultipart } from "../../../src/local/multipart";

async function encode(form: FormData): Promise<{ type: string; body: Buffer }> {
  const request = new Request("http://x/", { method: "POST", body: form });
  return {
    type: request.headers.get("content-type") ?? "",
    body: Buffer.from(await request.arrayBuffer()),
  };
}

describe("parseMultipart", () => {
  it("reads the fields and files a FormData body carries", async () => {
    const form = new FormData();
    form.append("key", "uploads/a/b");
    form.append("Content-Type", "image/png");
    form.append("file", new Blob([Buffer.from([0, 13, 10, 255])], { type: "image/png" }), "x.png");
    const { type, body } = await encode(form);
    expect(parseMultipart(type, body)).toEqual({
      fields: { key: "uploads/a/b", "Content-Type": "image/png" },
      files: { file: { body: Buffer.from([0, 13, 10, 255]), contentType: "image/png" } },
    });
  });

  it("returns undefined for other bodies and malformed forms", () => {
    expect(parseMultipart("application/json", Buffer.from("{}"))).toBeUndefined();
    expect(parseMultipart("multipart/form-data", Buffer.from(""))).toBeUndefined();
    const type = "multipart/form-data; boundary=b";
    expect(parseMultipart(type, Buffer.from("nothing here"))).toBeUndefined();
    expect(parseMultipart(type, Buffer.from("--b\r\nno end"))).toBeUndefined();
    expect(parseMultipart(type, Buffer.from("--b\r\nno blank line\r\n--b--"))).toBeUndefined();
    expect(
      parseMultipart(
        type,
        Buffer.from(
          '--b\r\nX: y\r\n\r\nunnamed\r\n--b\r\nContent-Disposition: form-data; name="f"; filename="a"\r\n\r\nbytes\r\n--b--',
        ),
      ),
    ).toEqual({
      fields: {},
      files: { f: { body: Buffer.from("bytes"), contentType: "application/octet-stream" } },
    });
  });
});
