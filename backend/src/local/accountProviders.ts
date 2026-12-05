import type { Logger } from "../logger";
import type { LegacyUser } from "../service/identity/identityProvider";
import { createAccountDeletion, type AccountDeletion } from "../service/account/accountDeletion";
import { createUserMigration, type MigrationReport } from "../service/account/userMigration";
import type { BlobStore } from "../service/blobs/blobStore";
import type { EventPublisher } from "../service/events/eventPublisher";
import { createInMemoryIdentityProvider } from "../service/identity/identityProvider";
import type { LetterService } from "../service/letter/letterService";
import type { Storage } from "./storage";

/** The local legacy pool's name; the in-memory directory ignores it. */
export const LOCAL_LEGACY_POOL = "local-legacy-pool";

/** Account deletion and the migration job on the local server, over the in-memory user directory. */
export function createAccountProviders(deps: {
  storage: Storage;
  letterService: LetterService;
  blobs: BlobStore;
  events: EventPublisher;
  log: Logger;
}): {
  deletion: AccountDeletion;
  migrate(users: LegacyUser[], notify: boolean): Promise<MigrationReport>;
  reset(): void;
} {
  const identity = createInMemoryIdentityProvider();
  const deletion = createAccountDeletion({
    ...deps.storage,
    letterService: deps.letterService,
    blobs: deps.blobs,
    identity,
    log: deps.log.child({ service: "accountDeletion" }),
  });
  const migration = createUserMigration({
    accounts: deps.storage.accounts,
    identity,
    events: deps.events,
    now: Date.now,
    log: deps.log.child({ job: "migrateUsers" }),
  });
  return {
    deletion,
    /** Seeds the legacy pool with these users, then runs the job as the cutover would. */
    migrate(users, notify) {
      identity.legacy.splice(0, identity.legacy.length, ...users);
      return migration.migrate(LOCAL_LEGACY_POOL, { notify });
    },
    reset() {
      identity.users.clear();
      identity.disabled.clear();
      identity.legacy.length = 0;
    },
  };
}
