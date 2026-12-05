import { randomUUID } from "node:crypto";
import type { UploadDao } from "../../dao/upload/uploadDao";
import type { Account } from "../../models/account";
import type { CreateUploadRequest } from "../../models/api/createUploadRequest";
import type { UploadTicket } from "../../models/api/uploadTicket";
import { PaymentRequiredError, RateLimitedError, ValidationError } from "../../models/errors";
import type { BlobStore } from "../blobs/blobStore";

/** Image types clients send, after converting HEIC (docs/specs/03-backend.md section 2.11). */
export const IMAGE_TYPES = ["image/jpeg", "image/png"];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const UPLOADS_PER_DAY = 100;
export const UPLOAD_GRANT_SECONDS = 10 * 60;
export const READ_URL_SECONDS = 15 * 60;

export interface UploadServiceDeps {
  uploads: UploadDao;
  blobs: BlobStore;
  now: () => number;
  newId?: () => string;
}

export interface UploadService {
  createTicket(account: Account, request: CreateUploadRequest): Promise<UploadTicket>;
  /**
   * Checks that every id names one of the account's uploads whose object exists,
   * and marks each `READY` for the letter. Throws `VALIDATION_ERROR` otherwise.
   */
  attach(accountId: string, uploadIds: readonly string[], letterId: string): Promise<void>;
  /** Presigned reads of the account's uploads, by id; ids without an upload are left out. */
  readUrls(accountId: string, uploadIds: readonly string[]): Promise<Record<string, string>>;
  /** Deletes the uploads the letter owns, objects first. */
  release(accountId: string, uploadIds: readonly string[], letterId: string): Promise<void>;
}

/** Uploads (docs/specs/03-backend.md section 2.11). */
export function createUploadService(deps: UploadServiceDeps): UploadService {
  const newId = deps.newId ?? randomUUID;
  return {
    async createTicket(account, request) {
      if (request.purpose === "KNOWLEDGE") {
        throw new ValidationError("Knowledge uploads are not available yet.", {
          fields: ["purpose"],
        });
      }
      if (request.purpose === "IMPORT" && account.membershipType !== "PREMIUM") {
        throw new PaymentRequiredError("Importing a photo needs Premium.");
      }
      if (!IMAGE_TYPES.includes(request.contentType)) {
        throw new ValidationError("Upload a JPEG or PNG image.", { fields: ["contentType"] });
      }
      if (request.size > MAX_IMAGE_BYTES) {
        throw new ValidationError("Images are at most 10 MB.", { fields: ["size"] });
      }
      const now = deps.now();
      const day = new Date(now).toISOString().slice(0, 10);
      if (!(await deps.uploads.reserve(account.id, day, UPLOADS_PER_DAY))) {
        throw new RateLimitedError("You have reached today's upload limit.", {
          limit: UPLOADS_PER_DAY,
        });
      }
      const uploadId = newId();
      const key = `uploads/${account.id}/${request.purpose}/${uploadId}`;
      await deps.uploads.create({
        accountId: account.id,
        uploadId,
        purpose: request.purpose,
        key,
        contentType: request.contentType,
        size: request.size,
        status: "PENDING",
        createdTimestamp: now,
      });
      const grant = await deps.blobs.presignUpload({
        key,
        contentType: request.contentType,
        maxBytes: request.size,
        expiresSeconds: UPLOAD_GRANT_SECONDS,
      });
      return { uploadId, ...grant, expiresAt: now + UPLOAD_GRANT_SECONDS * 1000 };
    },

    async attach(accountId, uploadIds, letterId) {
      for (const uploadId of new Set(uploadIds)) {
        const upload = await deps.uploads.get(accountId, uploadId);
        if (upload?.purpose !== "LETTER_IMAGE" && upload?.purpose !== "IMPORT") {
          throw new ValidationError("An image names an upload that does not exist.", {
            fields: ["content"],
            uploadId,
          });
        }
        if (upload.status === "READY") continue;
        if ((await deps.blobs.head(upload.key)) === undefined) {
          throw new ValidationError("An image has not finished uploading.", {
            fields: ["content"],
            uploadId,
          });
        }
        await deps.uploads.markReady(accountId, uploadId, letterId);
      }
    },

    async readUrls(accountId, uploadIds) {
      const entries = await Promise.all(
        [...new Set(uploadIds)].map(async (uploadId) => {
          const upload = await deps.uploads.get(accountId, uploadId);
          return upload === undefined
            ? undefined
            : ([uploadId, await deps.blobs.presignRead(upload.key, READ_URL_SECONDS)] as const);
        }),
      );
      return Object.fromEntries(entries.filter((entry) => entry !== undefined));
    },

    async release(accountId, uploadIds, letterId) {
      for (const uploadId of new Set(uploadIds)) {
        const upload = await deps.uploads.get(accountId, uploadId);
        if (upload?.letterId !== letterId) continue;
        await deps.blobs.delete(upload.key);
        await deps.uploads.delete(accountId, uploadId);
      }
    },
  };
}
