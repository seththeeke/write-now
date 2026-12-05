export { MeResponseSchema, EmailPreferencesSchema } from "@api-models/me";
export type { MeResponse, EmailPreferences } from "@api-models/me";
export { UpdateMeRequestSchema } from "@api-models/updateMeRequest";
export type { UpdateMeRequest } from "@api-models/updateMeRequest";
export { BlockListResponseSchema } from "@api-models/blockList";
export type { BlockListResponse } from "@api-models/blockList";

/** The word the account page asks for before deleting (docs/specs/03-backend.md section 2.1 rule 5). */
export const DELETE_CONFIRMATION = "DELETE";
