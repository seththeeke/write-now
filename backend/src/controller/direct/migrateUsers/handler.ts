import { z } from "zod";
import { logger } from "../../../logger";
import {
  MigrationReportSchema,
  type MigrationReportResponse,
} from "../../../models/api/migrationReport";
import { createUserMigration, type UserMigration } from "../../../service/account/userMigration";
import { createSnsEventPublisher } from "../../../service/events/snsEventPublisher";
import { createCognitoIdentityProvider } from "../../../service/identity/cognitoIdentityProvider";
import { createDynamoStorage, requiredEnv, tableNamesFrom } from "../../../service/storage";

/**
 * The cutover script names the legacy pool, so no pool id lives in the stack, and
 * asks for the "new home" email only in its own later step.
 */
const MigrateUsersInputSchema = z.object({
  legacyUserPoolId: z.string().min(1),
  notify: z.boolean().default(false),
});

/** The `migrateUsers` job over a deployed stage (docs/specs/03-backend.md section 2.1 rule 4). */
export function deployedUserMigration(env: NodeJS.ProcessEnv): UserMigration {
  return createUserMigration({
    accounts: createDynamoStorage(tableNamesFrom(env)).accounts,
    identity: createCognitoIdentityProvider({ userPoolId: requiredEnv(env, "USER_POOL_ID") }),
    events: createSnsEventPublisher(requiredEnv(env, "EVENTS_TOPIC_ARN")),
    now: Date.now,
    log: logger.child({ job: "migrateUsers" }),
  });
}

let job: UserMigration | undefined;

export const handler = async (input: unknown): Promise<MigrationReportResponse> => {
  const { legacyUserPoolId, notify } = MigrateUsersInputSchema.parse(input);
  job ??= deployedUserMigration(process.env);
  return MigrationReportSchema.parse(await job.migrate(legacyUserPoolId, { notify }));
};
