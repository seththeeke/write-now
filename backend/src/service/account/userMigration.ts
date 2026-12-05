import { randomUUID } from "node:crypto";
import type { AccountDao } from "../../dao/account/accountDao";
import type { Logger } from "../../logger";
import type { EventPublisher } from "../events/eventPublisher";
import type { IdentityProvider } from "../identity/identityProvider";

export interface UserMigrationDeps {
  accounts: AccountDao;
  identity: IdentityProvider;
  events: EventPublisher;
  now: () => number;
  log: Logger;
}

export interface MigrationReport {
  /** Accounts linked to a new user in this run. */
  linked: string[];
  /** Legacy users skipped: unverified, already in the stage pool, or without an account. */
  skipped: number;
}

export interface UserMigration {
  migrate(legacyPoolId: string): Promise<MigrationReport>;
}

/**
 * The `migrateUsers` job (docs/specs/03-backend.md section 2.1 rule 4). For each
 * verified legacy user with an account and no stage user it creates the user,
 * links the account and publishes `AccountMigrated`, whose email explains the
 * reset. Every account it sees gets its email claim. Running it again links nobody
 * twice. It logs account ids only.
 */
export function createUserMigration(deps: UserMigrationDeps): UserMigration {
  return {
    async migrate(legacyPoolId) {
      const report: MigrationReport = { linked: [], skipped: 0 };
      for (const user of await deps.identity.legacyUsers(legacyPoolId)) {
        const account = user.emailVerified
          ? await deps.accounts.findByEmail(user.email)
          : undefined;
        if (account === undefined) {
          report.skipped += 1;
          continue;
        }
        await deps.accounts.ensureClaim(account);
        if (await deps.identity.hasUser(user.email)) {
          report.skipped += 1;
          continue;
        }
        const sub = await deps.identity.createMigratedUser(user.email);
        const at = deps.now();
        await deps.accounts.update(account.id, {
          authenticationReferenceId: sub,
          linkedAt: at,
          migratedAt: at,
        });
        await deps.events.publish({
          type: "AccountMigrated",
          eventId: randomUUID(),
          occurredAt: at,
          accountId: account.id,
          email: user.email,
        });
        deps.log.info("account migrated", { accountId: account.id });
        report.linked.push(account.id);
      }
      return report;
    },
  };
}
