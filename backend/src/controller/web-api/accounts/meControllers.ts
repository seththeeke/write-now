import { MeResponseSchema } from "../../../models/api/me";
import { UpdateMeRequestSchema } from "../../../models/api/updateMeRequest";
import type { AccountService } from "../../../service/account/accountService";
import { parseBody } from "../shared/request";
import { json } from "../shared/responses";
import { resolveCaller, type ResolveOptions } from "../shared/resolveCaller";
import type { Controller } from "../shared/router";

export interface MeControllerDeps {
  accounts: AccountService;
  auth: ResolveOptions;
}

/** `GET /v1/me`: provisions or links the caller's account on first use, then returns it. */
export function createGetMeController(deps: MeControllerDeps): Controller {
  return async (event) => {
    const caller = resolveCaller(event, deps.auth);
    const account = await deps.accounts.resolve(caller);
    return json(200, MeResponseSchema.parse(deps.accounts.me(account, caller)));
  };
}

/** `PATCH /v1/me`: names, email preferences and the accepted Terms version. */
export function createPatchMeController(deps: MeControllerDeps): Controller {
  return async (event) => {
    const caller = resolveCaller(event, deps.auth);
    const request = parseBody(event, UpdateMeRequestSchema);
    const account = await deps.accounts.resolve(caller);
    return json(
      200,
      MeResponseSchema.parse(await deps.accounts.updateMe(account, caller, request)),
    );
  };
}
