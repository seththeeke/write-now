import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  createLocalBlobStore,
  diskBacking,
  memoryBacking,
  type BlobBacking,
} from "../../../../src/service/blobs/localBlobStore";

const roots: string[] = [];
afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

const backings: [string, () => Promise<BlobBacking>][] = [
  ["memory", () => Promise.resolve(memoryBacking())],
  [
    "disk",
    async () => {
      const root = await mkdtemp(join(tmpdir(), "blobs-"));
      roots.push(root);
      return diskBacking(root);
    },
  ],
];

describe.each(backings)("LocalBlobStore on %s", (_name, backing) => {
  it("accepts one upload per grant within its type and size, and reads it until expiry", async () => {
    let clock = 1_000;
    const store = createLocalBlobStore({
      backing: await backing(),
      baseUrl: () => "http://local",
      now: () => clock,
    });
    const grant = await store.presignUpload({
      key: "uploads/a/LETTER_IMAGE/u1",
      contentType: "image/png",
      maxBytes: 4,
      expiresSeconds: 60,
    });
    expect(grant.url).toBe("http://local/local/blobs");
    const png = Buffer.from("png");
    expect(await store.accept({ ...grant.fields, token: "x" }, png, "image/png")).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(await store.accept(grant.fields, png, "image/jpeg")).toMatchObject({ status: 400 });
    expect(await store.accept(grant.fields, Buffer.from("too big"), "image/png")).toMatchObject({
      status: 400,
    });
    expect(await store.accept(grant.fields, png, "image/png")).toEqual({
      ok: true,
      key: "uploads/a/LETTER_IMAGE/u1",
    });
    expect(await store.accept(grant.fields, png, "image/png")).toMatchObject({ status: 403 });
    expect(await store.head("uploads/a/LETTER_IMAGE/u1")).toEqual({
      size: 3,
      contentType: "image/png",
    });
    const url = new URL(await store.presignRead("uploads/a/LETTER_IMAGE/u1", 60));
    expect(url.pathname).toBe("/local/blobs/uploads/a/LETTER_IMAGE/u1");
    const expires = Number(url.searchParams.get("expires"));
    expect((await store.read("uploads/a/LETTER_IMAGE/u1", expires))?.body.toString()).toBe("png");
    clock += 61_000;
    expect(await store.read("uploads/a/LETTER_IMAGE/u1", expires)).toBeUndefined();
    await store.delete("uploads/a/LETTER_IMAGE/u1");
    expect(await store.head("uploads/a/LETTER_IMAGE/u1")).toBeUndefined();
    expect((await store.status()).available).toBe(true);
    expect(store.describe.length).toBeGreaterThan(0);
  });

  it("refuses expired grants and forgets everything on reset", async () => {
    let clock = 0;
    const store = createLocalBlobStore({
      backing: await backing(),
      baseUrl: () => "http://local",
      now: () => clock,
    });
    const grant = await store.presignUpload({
      key: "k/one",
      contentType: "image/png",
      maxBytes: 10,
      expiresSeconds: 1,
    });
    clock = 2_000;
    expect(await store.accept(grant.fields, Buffer.from("x"), "image/png")).toMatchObject({
      status: 403,
    });
    const fresh = await store.presignUpload({
      key: "k/two",
      contentType: "image/png",
      maxBytes: 10,
      expiresSeconds: 60,
    });
    await store.accept(fresh.fields, Buffer.from("x"), "image/png");
    await store.reset();
    expect(await store.head("k/two")).toBeUndefined();
  });
});

describe("diskBacking", () => {
  it("refuses keys that leave its root", async () => {
    const root = await mkdtemp(join(tmpdir(), "blobs-"));
    roots.push(root);
    await expect(
      diskBacking(root).write("../escape", Buffer.from("x"), "text/plain"),
    ).rejects.toThrow("leaves the blob root");
  });
});
