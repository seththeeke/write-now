# Playbook: Investigate Production

Status: Playbook. Used by any agent asked to investigate production. Gathers evidence and explains root cause; changes nothing.

## 1. Rules

1. Read-only. Only `describe-*`, `get-*`, `list-*`, `filter-log-events`, Logs Insights `start-query` and `get-query-results`, DynamoDB `query`, and `scan` with `--max-items`. Never `put-*`, `update-*`, `delete-*`, `invoke`, `cdk deploy` or data scripts. When a fix needs a write, describe it and stop.
2. Every command passes `--profile <aws.profile>` and `--region <aws.region>` from `blueprint.config.json`. Start with `aws sts get-caller-identity --profile <profile>`; when it fails, ask the owner to sign in (`aws sso login --profile <profile>`).
3. Logs and tables hold user data. Quote only what proves the point, and redact emails, names and tokens in the report.

## 2. Map the System

1. Stacks: `aws cloudformation describe-stacks --stack-name <ProjectName>App-<Stage> --query 'Stacks[0].Outputs' --profile <profile>`, and the same for `<ProjectName>Stateful-<Stage>`.
2. Functions and log groups follow `<ProjectName>-<Base>-<Stage>` (`docs/standards/aws.md` section 7): `aws logs describe-log-groups --log-group-name-prefix /aws/lambda/<ProjectName>- --profile <profile>`.
3. The route lists in `backend/src/controller/web-api/*/` map each path to its bundle and Lambda.

## 3. Investigate

1. Reproduce the symptom's time window and scope (stage, route, user, error text).
2. Query the bundle's logs with Logs Insights: errors and the request and response lines the controllers log, filtered to the window.
3. Check the default metrics for the API, Lambda (errors, throttles, duration) and DynamoDB (throttles) in the window.
4. Read the code path that produced the error, from controller to DAO.
5. Check recent deploys: `aws codepipeline list-pipeline-executions --pipeline-name <ProjectName> --profile <profile>` and `git log` for what shipped in the window.

## 4. Report

1. Symptom, in one sentence.
2. Root cause, with the evidence: log lines (redacted), metric values, the code path at `path:line`.
3. Impact: stage, window, how many requests or users.
4. Fix: the change that resolves it, described for a leg or a backlog item. Writes are listed for the owner, not run.
