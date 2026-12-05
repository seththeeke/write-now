import { Duration, RemovalPolicy } from "aws-cdk-lib";
import type { UserPoolClient } from "aws-cdk-lib/aws-cognito";
import {
  AccountRecovery,
  FeaturePlan,
  UserPool as CognitoUserPool,
  UserPoolEmail,
  UserPoolGroup,
  VerificationEmailStyle,
} from "aws-cdk-lib/aws-cognito";
import { Construct } from "constructs";
import { isProd, resourceName, type StageName } from "../config";
import { acknowledge } from "../nag";

export interface UserPoolProps {
  stage: StageName;
  /** The SES-verified domain email is sent from. */
  emailDomain: string;
  region: string;
  /**
   * Adds the `itest` client, whose admin password flow lets integration tests
   * sign in users they create (docs/specs/03-backend.md section 7). Test only.
   */
  itestClient?: boolean;
}

/** App clients of every stage's pool (docs/specs/02-infrastructure.md section 2.4). */
export const CLIENT_NAMES = ["web", "ios"] as const;
export type ClientName = (typeof CLIENT_NAMES)[number];

/** Cognito groups; Premium is an entitlement record, not a group. */
export const GROUP_NAMES = ["admin"] as const;

/**
 * The stage's Cognito User Pool `<Project>-Users-<Stage>`: email sign-in, self
 * sign-up with email verification by code, recovery by email, the Essentials
 * plan, SES email from the project domain, public `web` and `ios` clients with
 * SRP and refresh tokens, and the `admin` group. No Lambda triggers, so the
 * stateful stack depends on no code.
 */
export class UserPool extends Construct {
  readonly pool: CognitoUserPool;
  readonly clients: Record<ClientName, UserPoolClient>;
  readonly itestClient: UserPoolClient | undefined;

  constructor(scope: Construct, id: string, props: UserPoolProps) {
    super(scope, id);
    const prod = isProd(props.stage);
    this.pool = new CognitoUserPool(this, "Pool", {
      userPoolName: resourceName("Users", props.stage),
      signInAliases: { email: true },
      signInCaseSensitive: false,
      selfSignUpEnabled: true,
      autoVerify: { email: true },
      keepOriginal: { email: true },
      userVerification: {
        emailStyle: VerificationEmailStyle.CODE,
        emailSubject: "Your WriteNow verification code",
        emailBody: "Your WriteNow verification code is {####}.",
      },
      standardAttributes: { email: { required: true, mutable: true } },
      accountRecovery: AccountRecovery.EMAIL_ONLY,
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: false,
        tempPasswordValidity: Duration.days(7),
      },
      featurePlan: FeaturePlan.ESSENTIALS,
      deletionProtection: prod,
      removalPolicy: RemovalPolicy.RETAIN,
      email: UserPoolEmail.withSES({
        fromEmail: `noreply@${props.emailDomain}`,
        fromName: "WriteNow",
        replyTo: `support@${props.emailDomain}`,
        sesVerifiedDomain: props.emailDomain,
        sesRegion: props.region,
      }),
    });
    this.clients = {
      web: this.client("web"),
      ios: this.client("ios"),
    };
    this.itestClient =
      props.itestClient === true ? this.client("itest", { adminUserPassword: true }) : undefined;
    for (const group of GROUP_NAMES) {
      new UserPoolGroup(this, `Group-${group}`, {
        userPool: this.pool,
        groupName: group,
        description: "WriteNow administrators (docs/specs/09-admin-features.md).",
      });
    }
    acknowledge(this.pool, [
      {
        id: "AwsSolutions-COG1",
        reason:
          "Passwords need 8 characters with lowercase, uppercase and digits (docs/specs/02-infrastructure.md section 2.4), the legacy policy users already meet.",
      },
      {
        id: "AwsSolutions-COG2",
        reason:
          "MFA is not offered at launch; sign-in is by email and password with email recovery, as in the legacy app.",
      },
      {
        id: "AwsSolutions-COG8",
        reason:
          "Threat protection needs the Plus feature plan; the Essentials plan is free under 10,000 monthly active users.",
      },
    ]);
  }

  /** Every client whose ID tokens the API accepts. */
  get audiences(): UserPoolClient[] {
    return [
      ...Object.values(this.clients),
      ...(this.itestClient === undefined ? [] : [this.itestClient]),
    ];
  }

  private client(name: string, flows: { adminUserPassword?: boolean } = {}): UserPoolClient {
    return this.pool.addClient(`Client-${name}`, {
      userPoolClientName: name,
      generateSecret: false,
      authFlows: { userSrp: true, ...flows },
      disableOAuth: true,
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(30),
      enableTokenRevocation: true,
      preventUserExistenceErrors: true,
    });
  }
}
