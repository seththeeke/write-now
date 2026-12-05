import type { UploadItem } from "../../models/upload";
import type { UploadDao } from "./uploadDao";

/** `UploadDao` in memory, for the local server and unit tests. */
export function createInMemoryUploadDao(): UploadDao & { reset(): void } {
  const uploads = new Map<string, UploadItem>();
  const key = (accountId: string, id: string): string => `${accountId}/${id}`;
  return {
    get: (accountId, uploadId) => {
      const upload = uploads.get(key(accountId, uploadId));
      return Promise.resolve(upload === undefined ? undefined : structuredClone(upload));
    },
    listByAccount: (accountId) =>
      Promise.resolve(
        [...uploads.values()]
          .filter((upload) => upload.accountId === accountId)
          .map((upload) => structuredClone(upload)),
      ),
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
    reset: () => {
      uploads.clear();
    },
  };
}
