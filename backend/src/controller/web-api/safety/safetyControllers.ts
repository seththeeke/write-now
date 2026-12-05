import { BlockListResponseSchema } from "../../../models/api/blockList";
import { BlockRequestSchema } from "../../../models/api/blockRequest";
import { ReportRequestSchema } from "../../../models/api/reportRequest";
import type { AccountService } from "../../../service/account/accountService";
import type { SafetyService } from "../../../service/safety/safetyService";
import { parseBody, pathParameter } from "../shared/request";
import { json, noContent } from "../shared/responses";
import { resolveCaller, type ResolveOptions } from "../shared/resolveCaller";
import type { Controller } from "../shared/router";

export interface SafetyControllerDeps {
  accounts: AccountService;
  safety: SafetyService;
  auth: ResolveOptions;
}

async function signedIn(deps: SafetyControllerDeps, event: Parameters<Controller>[0]) {
  const caller = resolveCaller(event, deps.auth);
  return { caller, account: await deps.accounts.resolve(caller) };
}

/** Blocks and reports (docs/specs/03-backend.md section 2.8). */
export function createSafetyControllers(
  deps: SafetyControllerDeps,
): Record<"list" | "block" | "unblock" | "report", Controller> {
  return {
    list: async (event) => {
      const { account } = await signedIn(deps, event);
      return json(200, BlockListResponseSchema.parse(await deps.safety.list(account)));
    },
    block: async (event) => {
      const request = parseBody(event, BlockRequestSchema);
      const { caller, account } = await signedIn(deps, event);
      await deps.safety.block(account, caller, request);
      return noContent();
    },
    unblock: async (event) => {
      const accountId = pathParameter(event, "accountId");
      const { account } = await signedIn(deps, event);
      await deps.safety.unblock(account, accountId);
      return noContent();
    },
    report: async (event) => {
      const request = parseBody(event, ReportRequestSchema);
      const { caller, account } = await signedIn(deps, event);
      await deps.safety.report(account, caller, request);
      return noContent();
    },
  };
}
