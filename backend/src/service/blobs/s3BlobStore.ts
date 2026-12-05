import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { BlobStore } from "./blobStore";

export interface S3BlobStoreOptions {
  bucket: string;
  client?: S3Client;
}

/** The blobs capability over one S3 bucket. */
export function createS3BlobStore(options: S3BlobStoreOptions): BlobStore {
  const client = options.client ?? new S3Client({});
  const { bucket } = options;
  return {
    async presignUpload({ key, contentType, maxBytes, expiresSeconds }) {
      const post = await createPresignedPost(client, {
        Bucket: bucket,
        Key: key,
        Conditions: [
          ["content-length-range", 1, maxBytes],
          ["eq", "$Content-Type", contentType],
        ],
        Fields: { "Content-Type": contentType },
        Expires: expiresSeconds,
      });
      return { url: post.url, fields: post.fields };
    },
    presignRead: (key, expiresSeconds) =>
      getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), {
        expiresIn: expiresSeconds,
      }),
    async head(key) {
      try {
        const result = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return { size: result.ContentLength ?? 0, contentType: result.ContentType ?? "" };
      } catch (error: unknown) {
        if (error instanceof Error && (error.name === "NotFound" || error.name === "NoSuchKey"))
          return undefined;
        throw error;
      }
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
    async bytes(key) {
      try {
        const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        const bytes = await result.Body?.transformToByteArray();
        return bytes === undefined ? undefined : Buffer.from(bytes);
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "NoSuchKey") return undefined;
        throw error;
      }
    },
    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },
    status: () => Promise.resolve({ available: true, detail: `S3 bucket ${bucket}.` }),
  };
}
