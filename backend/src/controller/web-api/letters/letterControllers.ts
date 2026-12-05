import { z } from "zod";
import { CreateLetterRequestSchema } from "../../../models/api/createLetterRequest";
import { LetterResponseSchema } from "../../../models/api/letter";
import { LetterListResponseSchema } from "../../../models/api/letterList";
import { LetterRevisionResponseSchema } from "../../../models/api/letterRevision";
import { UpdateLetterRequestSchema } from "../../../models/api/updateLetterRequest";
import { CreateUploadRequestSchema } from "../../../models/api/createUploadRequest";
import { UploadTicketSchema } from "../../../models/api/uploadTicket";
import { ValidationError } from "../../../models/errors";
import type { AccountService } from "../../../service/account/accountService";
import type { LetterService } from "../../../service/letter/letterService";
import type { UploadService } from "../../../service/upload/uploadService";
import { parseBody, pathParameter } from "../shared/request";
import { json, noContent } from "../shared/responses";
import { resolveCaller, type ResolveOptions } from "../shared/resolveCaller";
import type { Controller } from "../shared/router";

export interface LetterControllerDeps {
  accounts: AccountService;
  letters: LetterService;
  uploads: UploadService;
  auth: ResolveOptions;
}

const ListQuerySchema = z.object({
  cursor: z.string().min(1).max(2000).optional(),
  folderId: z.string().min(1).max(64).optional(),
});

/** The caller and their account, provisioned on first use like every signed-in route. */
async function signedIn(deps: LetterControllerDeps, event: Parameters<Controller>[0]) {
  const caller = resolveCaller(event, deps.auth);
  return { caller, account: await deps.accounts.resolve(caller) };
}

export function createLetterControllers(
  deps: LetterControllerDeps,
): Record<"list" | "create" | "get" | "update" | "remove" | "upload", Controller> {
  return {
    list: async (event) => {
      const { account } = await signedIn(deps, event);
      const query = ListQuerySchema.safeParse(event.queryStringParameters ?? {});
      if (!query.success)
        throw new ValidationError("The query is not valid.", { fields: ["cursor", "folderId"] });
      const { cursor, folderId } = query.data;
      const page = await deps.letters.list(account, {
        ...(cursor === undefined ? {} : { cursor }),
        ...(folderId === undefined ? {} : { folderId }),
      });
      return json(200, LetterListResponseSchema.parse(page));
    },
    create: async (event) => {
      const request = parseBody(event, CreateLetterRequestSchema);
      const { caller, account } = await signedIn(deps, event);
      return json(
        201,
        LetterResponseSchema.parse(await deps.letters.create(account, caller, request)),
      );
    },
    get: async (event) => {
      const id = pathParameter(event, "id");
      const { caller, account } = await signedIn(deps, event);
      return json(200, LetterResponseSchema.parse(await deps.letters.get(account, caller, id)));
    },
    update: async (event) => {
      const id = pathParameter(event, "id");
      const request = parseBody(event, UpdateLetterRequestSchema);
      const { account } = await signedIn(deps, event);
      return json(
        200,
        LetterRevisionResponseSchema.parse(await deps.letters.update(account, id, request)),
      );
    },
    remove: async (event) => {
      const id = pathParameter(event, "id");
      const { account } = await signedIn(deps, event);
      await deps.letters.delete(account, id);
      return noContent();
    },
    upload: async (event) => {
      const request = parseBody(event, CreateUploadRequestSchema);
      const { account } = await signedIn(deps, event);
      return json(201, UploadTicketSchema.parse(await deps.uploads.createTicket(account, request)));
    },
  };
}
