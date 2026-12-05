export { CreateLetterRequestSchema } from "@api-models/createLetterRequest";
export type { CreateLetterRequest } from "@api-models/createLetterRequest";
export type { UpdateLetterRequest } from "@api-models/updateLetterRequest";
export { LetterRevisionResponseSchema } from "@api-models/letterRevision";
export type { LetterRevisionResponse } from "@api-models/letterRevision";
export { UploadTicketSchema } from "@api-models/uploadTicket";
export type { UploadTicket } from "@api-models/uploadTicket";
import type { LetterContent } from "./letter";

export { FontCatalogResponseSchema } from "@api-models/fontCatalog";
export type { Font, FontCatalogResponse } from "@api-models/fontCatalog";

/** Letter fields the editor saves; a draft held offline carries the revision it was based on. */
export interface DraftChanges {
  title?: string;
  content?: LetterContent;
  fontFamily?: string;
  stationeryKey?: string;
}

export interface StoredDraft {
  letterId: string;
  baseRevision: number;
  changes: DraftChanges;
  savedAt: number;
}
