import type { UploadItem } from "../../models/upload";
import type { UploadDao } from "./uploadDao";

/** `UploadDao` in memory, for the local server and unit tests. */
export function createInMemoryUploadDao(): UploadDao & { reset(): void } {
  const uploads = new Map<string, UploadItem>();
  const days = new Map<string, number>();
  const key = (accountId: string, id: string): string => `${accountId}/${id}`;
  return {
    get: (accountId, uploadId) => {
      const upload = uploads.get(key(accountId, uploadId));
      return Promise.resolve(upload === undefined ? undefined : structuredClone(upload));
    },
    create: (upload) => {
      uploads.set(key(upload.accountId, upload.uploadId), structuredClone(upload));
      return Promise.resolve();
    },
    markReady: (accountId, uploadId, letterId) => {
      const upload = uploads.get(key(accountId, uploadId));
      if (upload !== undefined) {
        upload.status = "READY";
        upload.letterId ??= letterId;
      }
      return Promise.resolve();
    },
    delete: (accountId, uploadId) => {
      uploads.delete(key(accountId, uploadId));
      return Promise.resolve();
    },
    reserve: (accountId, day, limit) => {
      const count = days.get(key(accountId, day)) ?? 0;
      if (count >= limit) return Promise.resolve(false);
      days.set(key(accountId, day), count + 1);
      return Promise.resolve(true);
    },
    reset: () => {
      uploads.clear();
      days.clear();
    },
  };
}
