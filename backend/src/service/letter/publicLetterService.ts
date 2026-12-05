import type { AccountDao } from "../../dao/account/accountDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { PublicLetter } from "../../models/api/publicLetter";
import { NotFoundError } from "../../models/errors";
import { authorNameOf } from "../inbox/authors";
import type { UploadService } from "../upload/uploadService";
import { contentOf, stationeryKeyOf } from "./legacyContent";
import { DEFAULT_FONT, imageIdsOf } from "./letterService";

export interface PublicLetterServiceDeps {
  letters: LetterDao;
  accounts: AccountDao;
  uploads: UploadService;
}

export interface PublicLetterService {
  get(id: string): Promise<PublicLetter>;
}

/**
 * Public letters (docs/specs/03-backend.md section 2.12 rule 3): a `PUBLIC` letter
 * not removed by moderation, for anyone with its link. Each read counts an open;
 * a lost race to count leaves the count one short rather than failing the read.
 */
export function createPublicLetterService(deps: PublicLetterServiceDeps): PublicLetterService {
  return {
    async get(id) {
      const letter = await deps.letters.get(id);
      if (letter?.authorization !== "PUBLIC" || letter.moderationStatus === "REMOVED") {
        throw new NotFoundError();
      }
      const opens = letter.openCount ?? 0;
      await deps.letters.patch(
        id,
        { openCount: opens + 1 },
        { attribute: "openCount", equals: opens, orAbsent: opens === 0 },
      );
      const content = contentOf(letter);
      const stationeryKey = stationeryKeyOf(letter);
      return {
        id: letter.id,
        title: letter.title,
        authorName: authorNameOf(await deps.accounts.get(letter.accountId)),
        content,
        fontFamily: letter.fontFamily ?? DEFAULT_FONT,
        ...(stationeryKey === undefined ? {} : { stationeryKey }),
        ...(letter.sentTimestamp === undefined ? {} : { sentTimestamp: letter.sentTimestamp }),
        imageUrls: await deps.uploads.readUrls(letter.accountId, imageIdsOf(content)),
      };
    },
  };
}
