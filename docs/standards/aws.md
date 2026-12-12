# AWS

Status: Standard.

Projects built from this blueprint run on AWS, with all infrastructure in TypeScript CDK in `cdk/`. The defaults below are what a project uses unless a spec states otherwise. A spec may choose a service outside these defaults, including one from another provider, by naming it, its cost and its local implementation.

## 1. Account Model

1. One AWS account per project. Test and Prod are two deployments of the same CDK stage class in that account, and the pipeline lives there too.
2. Region `us-east-1` by default (`aws.region` in `blueprint.config.json`). CloudFront certificates must be in `us-east-1`, and most Bedrock models arrive there first.
3. Nothing is created by hand except the items in `docs/runbooks/aws-account-setup.md` and `docs/runbooks/github-connection.md`.

## 2. Configuration

`blueprint.config.json` is the single source for the values below. The CDK app reads it at synth time (`cdk/lib/config.ts`), and `npm run configure` is the only way to change it.

| Field | Used for |
|---|---|
| `projectName` | Stack names, physical resource names, the pipeline name |
| `projectSlug` | Package names, SSM parameter paths, bucket name prefixes |
| `aws.profile`, `aws.region` | Every CLI and CDK command; the stack environment |
| `aws.agentProfile` | Every `aws` CLI command an agent runs in a Claude Code session (section 3) |
| `domain.name`, `domain.hostedZoneId` | Custom domains, certificates and DNS records, when set (section 12) |
| `alertEmail` | The email subscription on the alert topic |
| `github.repository`, `github.branch` | The pipeline source |
| `pipeline.triggerOnPush` | Whether a push to the branch starts the pipeline |
| `budget.monthlyUsd` | The AWS Budgets monthly limit |

## 3. Profile

1. Every `aws`, `cdk` and `sam` command passes `--profile <aws.profile>` explicitly. Package scripts carry it (`"synth": "cdk synth --profile <profile>"`), so the target account is visible in the command itself.
2. `scripts/guards/aws-profile-guard.py` runs before every agent shell command (Claude Code and Cursor hooks) and blocks any other profile, an unset `AWS_PROFILE`, inline credentials, redirected credential files and any AWS command without the project profile. `scripts/check-aws-profile.mjs` runs the same guard over every npm script, shell script, git hook and Makefile in `npm run check`.
3. Claude Code runs the guard with `--agent`. When `aws.agentProfile` is set, every `aws` command in that session passes `--profile <aws.agentProfile>` (a read-only key), and every other profile is blocked for `aws`. `cdk` and `sam` keep `--profile <aws.profile>`. Cursor, `npm run check` and the pipeline are unaffected.
4. Commands aimed at a local endpoint (`--endpoint-url http://localhost:...`) are the one exception.
5. Credentials stay in the developer's `~/.aws`, from IAM Identity Center (`aws configure sso`). They are never written into the repository, an environment file or a command line.
6. Always use the package's own CDK CLI (`npx cdk` inside `cdk/`), never a global install, so the CLI matches the library's schema version.

## 4. Deploy Safety Gate

1. Any command that creates, changes or deletes AWS resources (`cdk deploy`, `cdk destroy`, `cdk bootstrap`, mutating `aws` calls, data scripts, integration tests run from a laptop) needs the owner's explicit confirmation immediately before that run, every time. Approval for one run does not carry to the next.
2. Read-only commands (`cdk synth`, `cdk diff`, `describe-*`, `get-*`, `list-*`, log queries) need no confirmation.
3. The pipeline is the normal deploy path. A hand deploy of a stage is for debugging, and never targets Prod without the owner naming Prod.

## 5. Stacks

| Stack | Instances | Holds |
|---|---|---|
| `<ProjectName>Pipeline` | One | CodePipeline, CodeBuild projects, the alert topic, the budget, the optional schedule |
| `<ProjectName>Stateful-<Stage>` | Test, Prod | DynamoDB tables, Cognito User Pool, buckets that hold user data, secrets |
| `<ProjectName>App-<Stage>` | Test, Prod | HTTP API and its Lambdas, web hosting, stage `config.json`, schedules, queues, alarms, the domain records |

1. The stateful stack retains its resources on deletion and has termination protection in Prod. It changes rarely.
2. The app stack can be replaced freely. It depends on the stateful stack and receives its resources as constructor props; the stateful stack never references the app stack.
3. A new stack needs a spec.

## 6. Constructs

Every resource type is wrapped in a project construct in `cdk/lib/constructs/` that applies the defaults below. Stacks instantiate those constructs, never raw CDK resource classes, and a lint rule enforces it.

| Construct | Defaults |
|---|---|
| `Table` | On-demand billing, stage-suffixed name, `RemovalPolicy.RETAIN`, point-in-time recovery and deletion protection in Prod, optional TTL attribute and indexes from props |
| `Function` | `NodejsFunction`, Node.js 22, arm64, esbuild minify with source maps, explicit log group with 14 day retention, stage-suffixed name, JSON logging, `STAGE` environment variable, a role scoped to the exact ARNs it uses |
| `HttpApi` | API Gateway HTTP API, authorizer on every route except those marked public, CORS for the stage's web origins, JSON access logs, default throttling of 20 requests per second with a burst of 40 |
| `ApiBundle` | One Lambda per bundle, with routes built from the bundle's route list |
| `WebHosting` | Private S3 bucket, CloudFront with origin access control, SPA rewrite function, security headers, stage `config.json` |
| `UserPool` | Cognito User Pool with email sign-in, groups for tiers, managed login domain |
| `ScheduledJob` | EventBridge Scheduler schedule to a `Function`, with retries and a dead-letter queue |
| `Queue` | SQS queue with a dead-letter queue (three receives), SSL enforced |
| `Alarm` | CloudWatch alarm wired to the alert topic |
| `SiteDomain`, `ApiDomain` | ACM certificate, aliases and Route 53 records, when a domain is configured |

## 7. Naming

1. Every named resource gets an explicit physical name with the stage suffix: `<ProjectName>-<Base>-<Stage>` (`Acme-Orders-Test`), built by `resourceName()` in `cdk/lib/config.ts`. Nothing is left to a generated name.
2. Stacks are `<ProjectName><Kind>-<Stage>`, built by `stackName()`.
3. Buckets, whose names are global, are `<projectSlug>-<base>-<stage>-<account>`, lowercase.
4. Every stack is tagged `Project` and `Stage`.

## 8. Service Defaults

| Need | Service |
|---|---|
| Web app hosting | S3 and CloudFront (section 11) |
| HTTP API | API Gateway HTTP API with Lambda |
| Responses over 30 seconds or streamed (AI generation) | Lambda Function URL with response streaming (SSE), verifying the Cognito JWT inside the function |
| Compute | Lambda, Node.js 22, arm64 |
| Data | DynamoDB, on-demand, single-table design per bounded area |
| Sign-in | Cognito User Pool; an Identity Pool when clients need AWS credentials themselves (guest identities, direct Transcribe streaming) |
| Background work | SQS with a Lambda consumer |
| Fan-out | SNS to SQS, or DynamoDB Streams to a Lambda |
| Events | EventBridge |
| Schedules | EventBridge Scheduler |
| Multi-step workflows with retries | Step Functions |
| Files | S3 |
| Language models | Bedrock Converse (`docs/standards/ai-features.md`) |
| Speech to text, text to speech | Transcribe, Polly |
| Email | SES |
| Secrets | Secrets Manager |
| Account-specific identifiers (connection ARNs) | SSM Parameter Store |
| Analytics | Firehose to S3, Glue catalog, Athena |
| Logs, metrics, alarms | CloudWatch Logs (structured JSON), default metrics, alarms to the SNS alert topic |
| DNS and certificates | Route 53, ACM |
| CI/CD | CodePipeline V2 through CDK Pipelines, CodeBuild; GitHub Actions for pull request checks |
| Containers, only when Lambda cannot run the workload | ECS on Fargate, named in a spec with its hourly cost |

## 9. Cost

1. Serverless only by default: no resource with an hourly charge (NAT gateways, VPCs, provisioned concurrency, provisioned DynamoDB capacity, always-on compute) unless a spec states the resource and its monthly cost.
2. The pipeline stack creates an AWS Budgets monthly budget of `budget.monthlyUsd`, notifying the alert topic at 80% actual, 100% actual and 100% forecast.
3. Every spec that adds resources has a cost section with the estimated fixed monthly cost.
4. Telemetry beyond logs, default metrics and alarms (X-Ray, dashboards, custom metrics, RUM, Synthetics) is added by a spec when a need exists.

## 10. Pipeline

1. CDK Pipelines (`pipelines.CodePipeline`, pipeline type V2), self-mutating, in `<ProjectName>Pipeline`.
2. Source: the GitHub repository and branch from the config, through an AWS CodeConnections connection whose ARN is read from SSM at `/<projectSlug>/github-connection-arn`, so the repository holds no account identifiers. `pipeline.triggerOnPush` sets whether a push starts it; it can always be started on demand.
3. Synth: `node scripts/run-packages.mjs ci`, `npm run lint`, `npm test`, `npm run build`, `npm run test:functional`, then `cdk synth` with cdk-nag.
4. Stages in order: Deploy Test (stateful, then app); VerifyTest (`test:integration` in each package with `INTEGRATION_SCOPE=stage` against Test's outputs); Deploy Prod; VerifyProd (the same with `INTEGRATION_SCOPE=readonly`).
5. Verification steps run as `CodeBuildStep`s whose role holds only the grants the stage's constructs declare for its tests.
6. CodeBuild uses the ARM small Amazon Linux 2023 image with Node.js 22. A failed execution notifies the alert topic.
7. GitHub Actions runs the same synth gates on every pull request and push, with no AWS access.

## 11. Web Hosting

1. One web build serves every stage. Stage values (region, API URL, Cognito ids, feature settings) are written by CDK to `/config.json` in each stage's bucket, and the app loads and validates it at startup.
2. A CloudFront Function rewrites any path without a file extension to `/index.html`, so deep links load the app.
3. `index.html` and `config.json` are served with `Cache-Control: no-cache`; hashed assets cache for one year, immutable.
4. A response headers policy sets a Content Security Policy that allows only the stage's own API and AWS endpoints, plus HSTS, `X-Content-Type-Options` and `Referrer-Policy`.
5. Price class 100.

## 12. Domain

1. Stages serve from their default CloudFront and API Gateway URLs until `domain.name` and `domain.hostedZoneId` are set (`docs/runbooks/register-domain.md`).
2. With a domain, the stage class adds: Prod at `<domain>` and `api.<domain>`; Test at `test.<domain>` and `api.test.<domain>`.
3. The hosted zone is referenced by its attributes (`PublicHostedZone.fromHostedZoneAttributes`), never looked up, so synth needs no Route 53 access and writes no context.
4. Each consumer creates its own DNS-validated ACM certificate (a wildcard does not cover `api.test.<domain>`) and its own `A` and `AAAA` alias records.
5. CORS, Cognito callback URLs and the stage `config.json` list the custom domain and keep the default URLs.

## 13. Auth

1. Cognito User Pool per stage, in the stateful stack. Tiers are Cognito groups.
2. API routes use the HTTP API JWT authorizer by default. Routes for callers holding Identity Pool credentials use `AWS_IAM`, with route policies generated from the route lists.
3. The caller's identity comes from the request context through `resolveCaller`, never from a request body.

## 14. Security

1. cdk-nag `AwsSolutionsChecks` runs in synth. Every suppression carries a written reason naming why the finding does not apply.
2. IAM grants name specific ARNs. Wildcards appear only in CDK-generated roles, acknowledged with a reason.
3. The repository is safe to make public: no account ids, secrets or private endpoints. Client configuration (web `config.json`, mobile `xcconfig`) holds only public identifiers.
