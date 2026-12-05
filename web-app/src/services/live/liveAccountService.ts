import {
  BlockListResponseSchema,
  DELETE_CONFIRMATION,
  MeResponseSchema,
} from "../../models/account";
import type { AccountService } from "../types";
import { apiRequest, type AuthHeaders } from "./http";

export function createLiveAccountService(apiUrl: string, auth: AuthHeaders): AccountService {
  return {
    me: () => apiRequest(apiUrl, "/v1/me", { schema: MeResponseSchema, auth }),
    update: (changes) =>
      apiRequest(apiUrl, "/v1/me", {
        method: "PATCH",
        body: changes,
        schema: MeResponseSchema,
        auth,
      }),
    blocks: () => apiRequest(apiUrl, "/v1/blocks", { schema: BlockListResponseSchema, auth }),
    unblock: (accountId) =>
      apiRequest(apiUrl, `/v1/blocks/${encodeURIComponent(accountId)}`, { method: "DELETE", auth }),
    deleteAccount: () =>
      apiRequest(apiUrl, "/v1/me", {
        method: "DELETE",
        body: { confirm: DELETE_CONFIRMATION },
        auth,
      }),
  };
}
