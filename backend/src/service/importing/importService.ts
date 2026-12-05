import type { UploadDao } from "../../dao/upload/uploadDao";
import type { Account } from "../../models/account";
import type { Caller } from "../../models/caller";
import type { ImportLetterRequest } from "../../models/api/importLetterRequest";
import type { ImportResult } from "../../models/api/importResult";
import { PaymentRequiredError, ValidationError } from "../../models/errors";
import type { BlobStore } from "../blobs/blobStore";
import { DEFAULT_FONT, type LetterService } from "../letter/letterService";
import type { Ocr } from "../ocr/ocr";
import { assemble } from "./assemble";

export interface ImportServiceDeps {
  uploads: UploadDao;
  blobs: Pick<BlobStore, "bytes">;
  ocr: Ocr;
  letters: Pick<LetterService, "create">;
}

export interface ImportService {
  importPhoto(
    account: Account,
    caller: Caller,
    request: ImportLetterRequest,
  ): Promise<ImportResult>;
}

/** Photo import (docs/specs/03-backend.md section 2.11 rule 4): Premium only, and it counts as a new letter. */
export function createImportService(deps: ImportServiceDeps): ImportService {
  return {
    async importPhoto(account, caller, request) {
      if (account.membershipType !== "PREMIUM")
        throw new PaymentRequiredError("Importing a photo needs Premium.");
      const upload = await deps.uploads.get(account.id, request.uploadId);
      if (upload?.purpose !== "IMPORT") {
        throw new ValidationError("Upload the photo first.", { fields: ["uploadId"] });
      }
      const image = await deps.blobs.bytes(upload.key);
      if (image === undefined) {
        throw new ValidationError("The photo has not finished uploading.", {
          fields: ["uploadId"],
        });
      }
      const { content, confidence } = assemble(await deps.ocr.detect(image));
      if (content.blocks.length === 0) {
        throw new ValidationError("We could not find any writing in this photo.", {
          fields: ["uploadId"],
        });
      }
      const letter = await deps.letters.create(
        account,
        caller,
        { title: request.title, content, fontFamily: DEFAULT_FONT },
        { importUploadId: upload.uploadId },
      );
      return { letter, confidence };
    },
  };
}
