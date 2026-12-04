# Runbook: AWS Account Setup

Status: Runbook. Owner steps, once per project. An agent walks the owner through them, runs the read-only checks, and asks for confirmation before each mutating command.

## 1. Account

1. Use a dedicated AWS account for the project. To create one, sign up at `https://aws.amazon.com`, or add an account to an existing AWS Organization (Organizations console, Add an AWS account).
2. Secure the root user: turn on MFA, and do not create root access keys.
3. Billing console, Billing preferences: turn on free tier usage alerts and invoice email delivery. The pipeline stack adds the monthly budget later.

## 2. Sign-In Profile

The project uses one named AWS CLI profile, `aws.profile` in `blueprint.config.json`.

1. IAM Identity Center console: enable it in `us-east-1`. Create a user for yourself, create a permission set from the `AdministratorAccess` managed policy, and assign the user and permission set to the project account.
2. Install the AWS CLI v2 (`brew install awscli`), then run `aws configure sso --profile <profile>`: start URL from the Identity Center console, region `us-east-1`, the project account, the permission set, CLI default region `us-east-1`, output `json`.
3. Sign in whenever the session expires: `aws sso login --profile <profile>`.
4. Check: `aws sts get-caller-identity --profile <profile>` prints the project account id.
5. Record the profile in the project: `npm run configure -- --profile <profile> --region us-east-1`.

An IAM user with access keys works the same way through `aws configure --profile <profile>`. The keys stay in `~/.aws/credentials` and never enter the repository.

## 3. Alert Email

`npm run configure -- --alert-email <address>`. After the pipeline stack's first deploy, AWS sends a subscription confirmation to that address; open the link, or budget and alarm notifications never arrive.

## 4. CDK Bootstrap

After `SK-3` creates `cdk/`: `cd cdk && npx cdk bootstrap --profile <profile>`. Mutating; confirm first. Run it again only when a CDK release requires a newer bootstrap version, which `cdk deploy` reports.

## 5. New-Account Limits

A new account starts with limits that fail the first deploy. Request these early; each can take a day.

| Limit | Symptom | Request |
|---|---|---|
| CloudFront account verification | `Your account must be verified before you can add new CloudFront resources` | AWS Support, Account and billing case, quoting the message |
| CodeBuild concurrency for ARM small builds | `Cannot have more than 0 builds in queue for the account` | `aws service-quotas request-service-quota-increase --service-code codebuild --quota-code L-5ED1D25B --desired-value 2 --profile <profile> --region us-east-1` |
| Bedrock inference quotas | `ThrottlingException: Too many tokens per day` on the first model call | AWS Support, Service limit increase, Bedrock, `us-east-1`, asking for the default on-demand and cross-region inference quotas of each model the project uses |
| Anthropic models on Bedrock | Access denied on the first Claude call | Bedrock console, Model catalog: submit the one-time Anthropic use case form |

Check applied Bedrock quotas: `aws service-quotas list-service-quotas --service-code bedrock --profile <profile> --region us-east-1 --query "Quotas[?contains(QuotaName, '<model name>')].[QuotaName,Value]" --output text`.

## 6. Operating Notes

1. A stack that fails on first creation stays in `ROLLBACK_COMPLETE` and must be deleted before the next deploy: `aws cloudformation delete-stack --stack-name <stack> --profile <profile>`. Mutating; confirm first.
2. Each stage's `ApiUrl` and `WebUrl` are outputs of `<ProjectName>App-<Stage>`.
3. The first CodeStar notification rule in an account creates the service-linked role `AWSServiceRoleForCodeStarNotifications`, and the rule can fail with `Invalid request provided` while that role is still propagating. The role exists from then on; delete the rolled-back stack and deploy again.
4. The pipeline is named after `projectName` (`docs/standards/aws.md` section 2), which `scripts/watch-pipeline.mjs` relies on. Renaming a pipeline replaces it, and its failure notification rule is named `<pipeline>-PipelineFailed` so the replacement does not collide with the old rule.
5. An account bootstrapped years earlier keeps its old bootstrap version until `cdk bootstrap` runs again; WriteNow's account moved from version 14 to 34 on 2026-12-02.
