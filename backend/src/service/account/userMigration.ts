import { randomUUID } from "node:crypto";
import type { AccountDao } from "../../dao/account/accountDao";
import type { Account } from "../../models/account";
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
  /** Accounts sent the "new home" email in this run. */
  notified: string[];
  /** Legacy users skipped: unverified, already in the stage pool, or without an account. */
  skipped: number;
}

export interface MigrationOptions {
  /** Sends the "new home" email to every migrated account not yet told; false at cutover. */
  notify: boolean;
}

export interface UserMigration {
  migrate(legacyPoolId: string, options: MigrationOptions): Promise<MigrationReport>;
}

/**
 * The `migrateUsers` job (docs/specs/03-backend.md section 2.1 rule 4). For each
 * verified legacy user with an account and no stage user it creates the user, with
 * no message from the pool, and links the account. Every account it sees gets its
 * email claim. With `notify` it publishes `AccountMigrated` once per migrated
 * account, whose email points to "Forgot password". Running it again links and
 * tells nobody twice. It logs account ids only.
 */
export function createUserMigration(deps: UserMigrationDeps): UserMigration {
  return {
    async migrate(legacyPoolId, { notify }) {
      const report: MigrationReport = { linked: [], notified: [], skipped: 0 };
      const tell = async (account: Account, email: string): Promise<void> => {
        if (!notify || account.migrationNotifiedAt !== undefined) return;
        const at = deps.now();
        await deps.events.publish({
          type: "AccountMigrated",
          eventId: randomUUID(),
          occurredAt: at,
          accountId: account.id,
          email,
        });
        await deps.accounts.update(account.id, { migrationNotifiedAt: at });
        report.notified.push(account.id);
      };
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
          if (account.migratedAt !== undefined) await tell(account, user.email);
          report.skipped += 1;
          continue;
        }
        const sub = await deps.identity.createMigratedUser(user.email);
        const at = deps.now();
        const linked = await deps.accounts.update(account.id, {
          authenticationReferenceId: sub,
          linkedAt: at,
          migratedAt: at,
        });
        deps.log.info("account migrated", { accountId: account.id });
        report.linked.push(account.id);
        await tell(linked, user.email);
      }
      return report;
    },
  };
}
