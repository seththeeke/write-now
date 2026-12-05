import type { Folder } from "../../models/api/folder";
import type { FolderDao } from "./folderDao";

export function createInMemoryFolderDao(): FolderDao & { reset(): void } {
  const folders = new Map<string, Map<string, Folder>>();
  const mine = (accountId: string): Map<string, Folder> => {
    const existing = folders.get(accountId) ?? new Map<string, Folder>();
    folders.set(accountId, existing);
    return existing;
  };
  return {
    list: (accountId) =>
      Promise.resolve([...mine(accountId).values()].map((folder) => ({ ...folder }))),
    get: (accountId, folderId) => {
      const folder = mine(accountId).get(folderId);
      return Promise.resolve(folder === undefined ? undefined : { ...folder });
    },
    put: (accountId, folder) => {
      mine(accountId).set(folder.id, { ...folder });
      return Promise.resolve();
    },
    delete: (accountId, folderId) => {
      mine(accountId).delete(folderId);
      return Promise.resolve();
    },
    reset: () => {
      folders.clear();
    },
  };
}
