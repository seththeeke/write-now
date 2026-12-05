import { FolderSchema } from "../../../models/api/folder";
import { FolderListResponseSchema } from "../../../models/api/folderList";
import { FolderRequestSchema } from "../../../models/api/folderRequest";
import type { AccountService } from "../../../service/account/accountService";
import type { FolderService } from "../../../service/folder/folderService";
import { parseBody, pathParameter } from "../shared/request";
import { json, noContent } from "../shared/responses";
import { resolveCaller, type ResolveOptions } from "../shared/resolveCaller";
import type { Controller } from "../shared/router";

export interface FolderControllerDeps {
  accounts: AccountService;
  folders: FolderService;
  auth: ResolveOptions;
}

/** Folders (docs/specs/03-backend.md section 2.9). */
export function createFolderControllers(
  deps: FolderControllerDeps,
): Record<"listFolders" | "createFolder" | "renameFolder" | "deleteFolder", Controller> {
  const account = async (event: Parameters<Controller>[0]) =>
    deps.accounts.resolve(resolveCaller(event, deps.auth));
  return {
    listFolders: async (event) =>
      json(200, FolderListResponseSchema.parse(await deps.folders.list(await account(event)))),
    createFolder: async (event) => {
      const { name } = parseBody(event, FolderRequestSchema);
      return json(201, FolderSchema.parse(await deps.folders.create(await account(event), name)));
    },
    renameFolder: async (event) => {
      const id = pathParameter(event, "id");
      const { name } = parseBody(event, FolderRequestSchema);
      return json(
        200,
        FolderSchema.parse(await deps.folders.rename(await account(event), id, name)),
      );
    },
    deleteFolder: async (event) => {
      const id = pathParameter(event, "id");
      await deps.folders.delete(await account(event), id);
      return noContent();
    },
  };
}
