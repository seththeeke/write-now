/**
 * The blobs capability (docs/specs/03-backend.md section 6): presigned uploads and
 * reads of private objects. S3 in the stages, a directory under `backend/.local/blobs/`
 * on the local server, and a map in memory for tests and the `ci` preset.
 */

export interface UploadGrant {
  url: string;
  fields: Record<string, string>;
}

export interface BlobInfo {
  size: number;
  contentType: string;
}

export interface BlobStore {
  /** A form upload of exactly one object at `key`, with its type and largest size enforced. */
  presignUpload(input: {
    key: string;
    contentType: string;
    maxBytes: number;
    expiresSeconds: number;
  }): Promise<UploadGrant>;
  /** A URL that reads the object at `key` until it expires. */
  presignRead(key: string, expiresSeconds: number): Promise<string>;
  /** The object's size and type, or undefined when it does not exist. */
  head(key: string): Promise<BlobInfo | undefined>;
  /** The object's bytes, or undefined when it does not exist, as OCR reads a photo. */
  bytes(key: string): Promise<Buffer | undefined>;
  delete(key: string): Promise<void>;
  /** Writes an object the server made itself, such as a QR image. */
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  status(): Promise<{ available: boolean; detail: string }>;
}
