# Runbook: GitHub Connection

Status: Runbook. Owner steps, once per project, before the pipeline's first deploy (`docs/playbooks/walking-skeleton.md` section 2).

The pipeline reads the repository through an AWS CodeConnections connection. Its ARN is stored in SSM, so the repository holds no account identifier.

## Steps

1. Set the repository: `npm run configure -- --repo <owner/name> --branch main`.
2. Create the connection (mutating; confirm first):
   `aws codeconnections create-connection --provider-type GitHub --connection-name <ProjectName>-GitHub --profile <profile> --region <region>`.
   Copy the `ConnectionArn` from the output.
3. Store the ARN (mutating; confirm first):
   `aws ssm put-parameter --name /<projectSlug>/github-connection-arn --type String --value <ConnectionArn> --profile <profile> --region <region>`.
4. Authorize it by hand: AWS console, Developer Tools, Settings, Connections, `<ProjectName>-GitHub`, Update pending connection. Install the AWS Connector for GitHub app on the repository (or the account), then finish. The connection status reads Available.
5. Check: `aws codeconnections get-connection --connection-arn <ConnectionArn> --profile <profile> --region <region>` reports `ConnectionStatus` `AVAILABLE`.

## Notes

1. The CodeConnections source is a zip without `.git`. Repository checks fall back to walking the tree (`scripts/lib/repo-files.mjs`), so they work in the pipeline.
2. A private repository works the same way; the GitHub app needs access to it.
3. Connections created since the CodeConnections rename have `arn:aws:codeconnections:` ARNs and need the `codeconnections:UseConnection` action. CDK Pipelines grants only `codestar-connections:UseConnection`, so `DeliveryPipeline` adds the newer action to the source action's role; without it the source stage fails with an access denied error.
4. A run before the connection is authorized fails in its source stage; authorize first, then deploy the pipeline.
