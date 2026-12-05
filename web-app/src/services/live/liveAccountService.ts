import { MeResponseSchema } from "../../models/account";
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
  };
}
