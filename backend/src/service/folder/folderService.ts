import { randomUUID } from "node:crypto";
import type { FolderDao } from "../../dao/folder/folderDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { Account } from "../../models/account";
import type { Folder } from "../../models/api/folder";
import type { FolderListResponse } from "../../models/api/folderList";
import { NotFoundError, ValidationError } from "../../models/errors";

export const MAX_FOLDERS = 100;

export interface FolderServiceDeps {
  folders: FolderDao;
  letters: LetterDao;
  now: () => number;
  newId?: () => string;
}

export interface FolderService {
  list(account: Account): Promise<FolderListResponse>;
  create(account: Account, name: string): Promise<Folder>;
  rename(account: Account, id: string, name: string): Promise<Folder>;
  /** Deletes a folder and files its letters as unfiled. */
  delete(account: Account, id: string): Promise<void>;
  /** Checks a letter's folder belongs to its author. */
  check(account: Account, id: string): Promise<void>;
}

/** Folders (docs/specs/03-backend.md section 2.9): one level deep, at most 100 per account. */
export function createFolderService(deps: FolderServiceDeps): FolderService {
  const newId = deps.newId ?? randomUUID;
  const owned = async (account: Account, id: string): Promise<Folder> => {
    const folder = await deps.folders.get(account.id, id);
    if (folder === undefined) throw new NotFoundError();
    return folder;
  };
  return {
    async list(account) {
      const folders = await deps.folders.list(account.id);
      return { folders: folders.sort((a, b) => a.name.localeCompare(b.name)) };
    },
    async create(account, name) {
      if ((await deps.folders.list(account.id)).length >= MAX_FOLDERS) {
        throw new ValidationError(`You can have at most ${String(MAX_FOLDERS)} folders.`, {
          fields: ["name"],
        });
      }
      const folder = { id: newId(), name, createdAt: deps.now() };
      await deps.folders.put(account.id, folder);
      return folder;
    },
    async rename(account, id, name) {
      const folder = { ...(await owned(account, id)), name };
      await deps.folders.put(account.id, folder);
      return folder;
    },
    async delete(account, id) {
      await owned(account, id);
      let cursor: string | undefined;
      do {
        const page = await deps.letters.listByAccount(account.id, {
          ...(cursor === undefined ? {} : { cursor }),
        });
        for (const letter of page.items) {
          if (letter.folderId === id) await deps.letters.patch(letter.id, { folderId: undefined });
        }
        cursor = page.cursor;
      } while (cursor !== undefined);
      await deps.folders.delete(account.id, id);
    },
    async check(account, id) {
      if ((await deps.folders.get(account.id, id)) === undefined) {
        throw new ValidationError("Choose one of your folders.", { fields: ["folderId"] });
      }
    },
  };
}
