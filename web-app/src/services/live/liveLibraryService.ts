import {
  FolderListResponseSchema,
  FolderSchema,
  InboxResponseSchema,
  LetterListResponseSchema,
  LetterResponseSchema,
  LetterRevisionResponseSchema,
  ScheduledShareListResponseSchema,
} from "../../models/library";
import type { InboxService, LibraryService, ScheduledService } from "../types";
import { apiRequest, type AuthHeaders } from "./http";

const query = (params: Record<string, string | undefined>): string => {
  const search = new URLSearchParams(
    Object.entries(params).filter((entry): entry is [string, string] => entry[1] !== undefined),
  ).toString();
  return search.length > 0 ? `?${search}` : "";
};

export function createLiveLibraryService(apiUrl: string, auth: AuthHeaders): LibraryService {
  return {
    letters: ({ folderId, cursor }) =>
      apiRequest(apiUrl, `/v1/letters${query({ folderId, cursor })}`, {
        schema: LetterListResponseSchema,
        auth,
      }),
    async moveLetter(id, folderId) {
      /* A move is a save like any other, so it carries the letter's current revision. */
      const letter = await apiRequest(apiUrl, `/v1/letters/${encodeURIComponent(id)}`, {
        schema: LetterResponseSchema,
        auth,
      });
      await apiRequest(apiUrl, `/v1/letters/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: { expectedRevision: letter.revision, folderId },
        schema: LetterRevisionResponseSchema,
        auth,
      });
    },
    folders: () => apiRequest(apiUrl, "/v1/folders", { schema: FolderListResponseSchema, auth }),
    createFolder: (name) =>
      apiRequest(apiUrl, "/v1/folders", {
        method: "POST",
        body: { name },
        schema: FolderSchema,
        auth,
      }),
    renameFolder: (id, name) =>
      apiRequest(apiUrl, `/v1/folders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: { name },
        schema: FolderSchema,
        auth,
      }),
    deleteFolder: (id) =>
      apiRequest(apiUrl, `/v1/folders/${encodeURIComponent(id)}`, { method: "DELETE", auth }),
  };
}

export function createLiveInboxService(apiUrl: string, auth: AuthHeaders): InboxService {
  return {
    list: (cursor) =>
      apiRequest(apiUrl, `/v1/inbox${query({ cursor })}`, { schema: InboxResponseSchema, auth }),
    unlock: (letterId, code) =>
      apiRequest(apiUrl, "/v1/inbox/unlock", {
        method: "POST",
        body: { letterId, code },
        schema: LetterResponseSchema,
        auth,
      }),
  };
}

export function createLiveScheduledService(apiUrl: string, auth: AuthHeaders): ScheduledService {
  return {
    list: () =>
      apiRequest(apiUrl, "/v1/scheduled-shares", {
        schema: ScheduledShareListResponseSchema,
        auth,
      }),
    cancel: (letterId) =>
      apiRequest(apiUrl, `/v1/scheduled-shares/${encodeURIComponent(letterId)}`, {
        method: "DELETE",
        auth,
      }),
  };
}
