import type { AccountDao } from "../../dao/account/accountDao";
import type { FolderDao } from "../../dao/folder/folderDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { SafetyDao } from "../../dao/safety/safetyDao";
import type { UploadDao } from "../../dao/upload/uploadDao";
import type { Logger } from "../../logger";
import type { Account } from "../../models/account";
import type { BlobStore } from "../blobs/blobStore";
import type { IdentityProvider } from "../identity/identityProvider";
import type { LetterService } from "../letter/letterService";

export interface AccountDeletionDeps {
  accounts: AccountDao;
  letters: LetterDao;
  letterService: Pick<LetterService, "delete">;
  uploads: UploadDao;
  blobs: Pick<BlobStore, "delete">;
  folders: FolderDao;
  safety: SafetyDao;
  identity: Pick<IdentityProvider, "deleteUser">;
  log: Logger;
}

export interface AccountDeletion {
  delete(account: Account): Promise<void>;
}

/**
 * `DELETE /v1/me` (docs/specs/03-backend.md section 2.1 rule 5): the account's
 * letters with their schedules, receipts and images, its other uploads, folders,
 * blocks and reported marks, its user, and last the account and its email claim,
 * so a deletion that stops partway can run again. Letters others sent stay theirs.
 */
export function createAccountDeletion(deps: AccountDeletionDeps): AccountDeletion {
  return {
    async delete(account) {
      let letters = 0;
      for (;;) {
        /* Each pass deletes the page it read, so the next pass starts from the top. */
        const page = await deps.letters.listByAccount(account.id, { limit: 50 });
        for (const letter of page.items) await deps.letterService.delete(account, letter.id);
        letters += page.items.length;
        if (page.items.length === 0 || page.cursor === undefined) break;
      }
      for (const upload of await deps.uploads.listByAccount(account.id)) {
        await deps.blobs.delete(upload.key);
        await deps.uploads.delete(account.id, upload.uploadId);
      }
      for (const folder of await deps.folders.list(account.id))
        await deps.folders.delete(account.id, folder.id);
      await deps.safety.deleteOwned(account.id);
      if (account.email !== undefined) await deps.identity.deleteUser(account.email);
      await deps.accounts.delete(account);
      deps.log.info("account deleted", { accountId: account.id, letters });
    },
  };
}
