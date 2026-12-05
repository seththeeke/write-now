import type { AccountDao } from "../dao/account/accountDao";
import { createInMemoryAccountDao } from "../dao/account/inMemoryAccountDao";
import { createInMemoryLetterDao } from "../dao/letter/inMemoryLetterDao";
import type { LetterDao } from "../dao/letter/letterDao";
import { createDynamoStorage } from "../service/storage";
import type { Capabilities } from "./settings";

/** The Test stage's tables, which `dynamodb-test` reads with the project profile. */
export const TEST_TABLES = {
  account: "WriteNow-Account-Test",
  letter: "WriteNow-Document-Test",
  library: "WriteNow-Library-Test",
} as const;

export interface Storage {
  accounts: AccountDao;
  letters: LetterDao;
  /** Whether the DAOs hold state in this process, which seeds and resets act on. */
  inMemory: boolean;
  describe: string;
  reset(): void;
}

/** The storage capability for a preset (docs/specs/03-backend.md section 6). */
export function createStorage(choice: Capabilities["storage"]): Storage {
  if (choice === "dynamodb-test") {
    return {
      ...createDynamoStorage(TEST_TABLES),
      inMemory: false,
      describe: "The Test stage's DynamoDB tables, with the project profile.",
      reset: () => undefined,
    };
  }
  const accounts = createInMemoryAccountDao();
  const letters = createInMemoryLetterDao();
  return {
    accounts,
    letters,
    inMemory: true,
    describe: "In-memory DAOs; state lasts until the server stops or /local/reset.",
    reset: () => {
      accounts.reset();
      letters.reset();
    },
  };
}
