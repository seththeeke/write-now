import { ImportResultSchema } from "../../models/importing";
import {
  LetterRevisionResponseSchema,
  UploadTicketSchema,
  type UploadTicket,
} from "../../models/editor";
import { LetterResponseSchema } from "../../models/library";
import { PublicLetterSchema, ScheduledShareSchema, ShareResultSchema } from "../../models/share";
import type { LetterService, UploadService } from "../types";
import { apiRequest, type AuthHeaders } from "./http";

export function createLiveLetterService(apiUrl: string, auth: AuthHeaders): LetterService {
  const path = (id: string): string => `/v1/letters/${encodeURIComponent(id)}`;
  return {
    get: (id) => apiRequest(apiUrl, path(id), { schema: LetterResponseSchema, auth }),
    create: (request) =>
      apiRequest(apiUrl, "/v1/letters", {
        method: "POST",
        body: request,
        schema: LetterResponseSchema,
        auth,
      }),
    update: (id, request) =>
      apiRequest(apiUrl, path(id), {
        method: "PATCH",
        body: request,
        schema: LetterRevisionResponseSchema,
        auth,
      }),
    remove: (id) => apiRequest(apiUrl, path(id), { method: "DELETE", auth }),
    share: (id, request) =>
      apiRequest(apiUrl, `${path(id)}/share`, {
        method: "POST",
        body: request,
        schema: ShareResultSchema,
        auth,
      }),
    schedule: (id, request) =>
      apiRequest(apiUrl, `${path(id)}/schedule`, {
        method: "POST",
        body: request,
        schema: ScheduledShareSchema,
        auth,
      }),
    readPublic: (id) =>
      apiRequest(apiUrl, `/v1/public/letters/${encodeURIComponent(id)}`, {
        schema: PublicLetterSchema,
      }),
    importPhoto: (uploadId, title) =>
      apiRequest(apiUrl, "/v1/letters/import", {
        method: "POST",
        body: { uploadId, title },
        schema: ImportResultSchema,
        auth,
      }),
  };
}

/** Posts the file to the grant's URL with its fields, as S3 takes a presigned post. */
export type PostForm = (
  ticket: UploadTicket,
  file: Blob,
  onProgress: (fraction: number) => void,
) => Promise<void>;

export const xhrPostForm: PostForm = (ticket, file, onProgress) =>
  new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(ticket.fields)) form.append(name, value);
    form.append("file", file);
    const request = new XMLHttpRequest();
    request.open("POST", ticket.url);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error("The photo did not upload. Try again."));
    };
    request.onerror = () => {
      reject(new Error("The photo did not upload. Check your connection."));
    };
    request.send(form);
  });

export function createLiveUploadService(
  apiUrl: string,
  auth: AuthHeaders,
  post: PostForm = xhrPostForm,
): UploadService {
  return {
    async upload(file, onProgress, purpose = "LETTER_IMAGE") {
      const ticket = await apiRequest(apiUrl, "/v1/uploads", {
        method: "POST",
        body: { purpose, contentType: file.type, size: file.size },
        schema: UploadTicketSchema,
        auth,
      });
      onProgress(0);
      await post(ticket, file, onProgress);
      onProgress(1);
      return ticket.uploadId;
    },
  };
}
