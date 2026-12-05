import { ImportLetterRequestSchema } from "../../../models/api/importLetterRequest";
import { ImportResultSchema } from "../../../models/api/importResult";
import type { AccountService } from "../../../service/account/accountService";
import type { ImportService } from "../../../service/importing/importService";
import { parseBody } from "../shared/request";
import { json } from "../shared/responses";
import { resolveCaller, type ResolveOptions } from "../shared/resolveCaller";
import type { Controller } from "../shared/router";

/** `POST /v1/letters/import` (docs/specs/03-backend.md section 2.11 rule 4). */
export function createImportController(deps: {
  accounts: AccountService;
  imports: ImportService;
  auth: ResolveOptions;
}): Controller {
  return async (event) => {
    const request = parseBody(event, ImportLetterRequestSchema);
    const caller = resolveCaller(event, deps.auth);
    const account = await deps.accounts.resolve(caller);
    return json(
      201,
      ImportResultSchema.parse(await deps.imports.importPhoto(account, caller, request)),
    );
  };
}
