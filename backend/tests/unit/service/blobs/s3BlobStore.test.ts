import { S3Client } from "@aws-sdk/client-s3";
import { describe, expect, it, vi } from "vitest";
import { createS3BlobStore } from "../../../../src/service/blobs/s3BlobStore";

function client(send: (command: unknown) => Promise<unknown>): S3Client {
  const s3 = new S3Client({
    region: "us-east-1",
    credentials: { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "secret" },
  });
  vi.spyOn(s3, "send").mockImplementation(send as never);
  return s3;
}

describe("S3BlobStore", () => {
  it("presigns a post with the type and size conditions, and a get", async () => {
    const store = createS3BlobStore({ bucket: "b", client: client(() => Promise.resolve({})) });
    const grant = await store.presignUpload({
      key: "uploads/a/LETTER_IMAGE/u1",
      contentType: "image/png",
      maxBytes: 10,
      expiresSeconds: 600,
    });
    expect(grant.url).toContain("b");
    expect(grant.fields).toMatchObject({
      key: "uploads/a/LETTER_IMAGE/u1",
      "Content-Type": "image/png",
    });
    const policy = JSON.parse(Buffer.from(grant.fields["Policy"] ?? "", "base64").toString()) as {
      conditions: unknown[];
    };
    expect(policy.conditions).toContainEqual(["content-length-range", 1, 10]);
    expect(policy.conditions).toContainEqual(["eq", "$Content-Type", "image/png"]);
    const read = await store.presignRead("uploads/a/LETTER_IMAGE/u1", 900);
    expect(read).toContain("X-Amz-Expires=900");
    expect(await store.status()).toEqual({ available: true, detail: "S3 bucket b." });
  });

  it("heads, treats a missing object as undefined, rethrows other failures, and deletes", async () => {
    const send = vi.fn((command: unknown) => {
      const name = (command as { constructor: { name: string } }).constructor.name;
      const key = (command as { input: { Key: string } }).input.Key;
      if (name === "HeadObjectCommand" && key === "missing") {
        const error = new Error("missing");
        error.name = "NotFound";
        return Promise.reject(error);
      }
      if (name === "HeadObjectCommand" && key === "broken")
        return Promise.reject(new Error("boom"));
      if (name === "HeadObjectCommand" && key === "bare") return Promise.resolve({});
      return Promise.resolve({ ContentLength: 3, ContentType: "image/png" });
    });
    const store = createS3BlobStore({ bucket: "b", client: client(send) });
    expect(await store.head("k")).toEqual({ size: 3, contentType: "image/png" });
    expect(await store.head("bare")).toEqual({ size: 0, contentType: "" });
    expect(await store.head("missing")).toBeUndefined();
    await expect(store.head("broken")).rejects.toThrow("boom");
    await store.delete("k");
    expect(send).toHaveBeenCalledTimes(5);
  });

  it("reads an object's bytes, treating a missing object or body as undefined", async () => {
    const send = vi.fn((command: unknown) => {
      const key = (command as { input: { Key: string } }).input.Key;
      if (key === "missing")
        return Promise.reject(Object.assign(new Error("missing"), { name: "NoSuchKey" }));
      if (key === "broken") return Promise.reject(new Error("boom"));
      if (key === "empty") return Promise.resolve({});
      return Promise.resolve({
        Body: { transformToByteArray: () => Promise.resolve(new Uint8Array([1, 2])) },
      });
    });
    const store = createS3BlobStore({ bucket: "b", client: client(send) });
    expect(await store.bytes("k")).toEqual(Buffer.from([1, 2]));
    expect(await store.bytes("empty")).toBeUndefined();
    expect(await store.bytes("missing")).toBeUndefined();
    await expect(store.bytes("broken")).rejects.toThrow("boom");
  });

  it("builds its own client when none is given", () => {
    expect(createS3BlobStore({ bucket: "b" })).toBeDefined();
  });
});
