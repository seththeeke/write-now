import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import type { BlobInfo, BlobStore } from "./blobStore";

/**
 * Where a local blob store keeps object bytes: a directory on disk for the `local`
 * preset, or a map in memory for tests and the `ci` preset.
 */
export interface BlobBacking {
  read(key: string): Promise<{ body: Buffer; contentType: string } | undefined>;
  write(key: string, body: Buffer, contentType: string): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
  describe: string;
}

export function memoryBacking(): BlobBacking {
  const objects = new Map<string, { body: Buffer; contentType: string }>();
  return {
    read: (key) => Promise.resolve(objects.get(key)),
    write: (key, body, contentType) => {
      objects.set(key, { body, contentType });
      return Promise.resolve();
    },
    remove: (key) => {
      objects.delete(key);
      return Promise.resolve();
    },
    clear: () => {
      objects.clear();
      return Promise.resolve();
    },
    describe: "In-memory blobs; they last until the server stops or /local/reset.",
  };
}

export function diskBacking(root: string): BlobBacking {
  const fileOf = (key: string): string => {
    const file = resolve(root, key);
    if (!file.startsWith(`${root}${sep}`)) throw new Error(`Key ${key} leaves the blob root.`);
    return file;
  };
  return {
    async read(key) {
      try {
        const [body, contentType] = await Promise.all([
          readFile(fileOf(key)),
          readFile(`${fileOf(key)}.type`, "utf8"),
        ]);
        return { body, contentType };
      } catch {
        return undefined;
      }
    },
    async write(key, body, contentType) {
      await mkdir(dirname(fileOf(key)), { recursive: true });
      await writeFile(fileOf(key), body);
      await writeFile(`${fileOf(key)}.type`, contentType);
    },
    async remove(key) {
      await rm(fileOf(key), { force: true });
      await rm(`${fileOf(key)}.type`, { force: true });
    },
    async clear() {
      await rm(root, { recursive: true, force: true });
    },
    describe: `Blobs on disk under ${root}.`,
  };
}

interface Ticket {
  key: string;
  contentType: string;
  maxBytes: number;
  expiresAt: number;
}

export type UploadOutcome =
  { ok: true; key: string } | { ok: false; status: 400 | 403; message: string };

/** What the local server's blob routes call. */
export interface LocalBlobStore extends BlobStore {
  /** Accepts a form upload made with a grant from `presignUpload`. */
  accept(fields: Record<string, string>, body: Buffer, contentType: string): Promise<UploadOutcome>;
  /** Reads an object for a URL from `presignRead`. */
  read(key: string, expires: number): Promise<{ body: Buffer; contentType: string } | undefined>;
  /** Reads an object under `public/`, which CloudFront serves without a signature in the stages. */
  readPublic(key: string): Promise<{ body: Buffer; contentType: string } | undefined>;
  reset(): Promise<void>;
  describe: string;
}

export interface LocalBlobStoreOptions {
  backing: BlobBacking;
  /** The local server's address, known once it listens. */
  baseUrl: () => string;
  now?: () => number;
}

/**
 * The blobs capability on the local server, with the semantics of S3 presigned
 * posts and gets: a grant names one key, type and largest size and expires; a
 * read URL expires. The server's `/local/blobs` routes serve both.
 */
export function createLocalBlobStore(options: LocalBlobStoreOptions): LocalBlobStore {
  const now = options.now ?? Date.now;
  const { backing } = options;
  const tickets = new Map<string, Ticket>();
  const blobsUrl = (): string => `${options.baseUrl()}/local/blobs`;
  return {
    presignUpload({ key, contentType, maxBytes, expiresSeconds }) {
      const token = randomUUID();
      tickets.set(token, { key, contentType, maxBytes, expiresAt: now() + expiresSeconds * 1000 });
      return Promise.resolve({
        url: blobsUrl(),
        fields: { key, token, "Content-Type": contentType },
      });
    },
    presignRead: (key, expiresSeconds) =>
      Promise.resolve(
        `${blobsUrl()}/${key.split("/").map(encodeURIComponent).join("/")}?expires=${String(now() + expiresSeconds * 1000)}`,
      ),
    async head(key): Promise<BlobInfo | undefined> {
      const object = await backing.read(key);
      return object === undefined
        ? undefined
        : { size: object.body.length, contentType: object.contentType };
    },
    bytes: async (key) => (await backing.read(key))?.body,
    delete: (key) => backing.remove(key),
    put: (key, body, contentType) => backing.write(key, body, contentType),
    readPublic: (key) =>
      key.startsWith("public/") ? backing.read(key) : Promise.resolve(undefined),
    status: () => Promise.resolve({ available: true, detail: backing.describe }),
    async accept(fields, body, contentType) {
      const token = fields["token"] ?? "";
      const ticket = tickets.get(token);
      if (ticket === undefined || ticket.expiresAt < now() || ticket.key !== fields["key"])
        return { ok: false, status: 403, message: "The upload grant is not valid." };
      if (fields["Content-Type"] !== ticket.contentType || contentType !== ticket.contentType)
        return { ok: false, status: 400, message: "The content type does not match the grant." };
      if (body.length === 0 || body.length > ticket.maxBytes)
        return { ok: false, status: 400, message: "The file size is outside the grant." };
      tickets.delete(token);
      await backing.write(ticket.key, body, ticket.contentType);
      return { ok: true, key: ticket.key };
    },
    read: (key, expires) => (expires < now() ? Promise.resolve(undefined) : backing.read(key)),
    async reset() {
      tickets.clear();
      await backing.clear();
    },
    describe: backing.describe,
  };
}
