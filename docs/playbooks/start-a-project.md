# Playbook: Start a Project

Status: Playbook. Phase 0 of `docs/standards/specs-and-legs.md` section 3.

Turns a fork of the blueprint into a configured project with a brief and a spec index. The agent asks; the owner decides.

## 1. Configure

1. Ask the owner for: the project name (PascalCase), the slug (kebab case), the AWS profile name, the region (default `us-east-1`), the GitHub repository (`owner/name`), the alert email, and which clients are in scope (web, iOS).
2. Run `npm run configure -- --name <Name> --slug <slug> --profile <profile> --region <region> --repo <owner/name> --alert-email <email>`.
3. For each package out of scope, run `npm run configure -- --remove-package <name>` and `git rm -r <name>`. A project without a web or mobile client keeps `backend/` and `cdk/`.
4. Run `npm run setup` and `npm run check`. Both pass on a fresh fork.
5. Run `aws sts get-caller-identity --profile <profile>`. When it fails, walk the owner through `docs/runbooks/aws-account-setup.md` before going on.

## 2. Brief

1. Ask the owner to describe the idea in their own words: the problem, who it is for, and what success looks like.
2. Write `docs/brief.md` from `docs/templates/project-brief.md`, keeping the owner's words where they are already declarative.
3. Ask clarifying questions in batches of at most ten, grouped by topic, covering everything the brief leaves open that changes what gets built: users and identity, data kept and for how long, each client's scope, AI behavior, metrics, cost ceiling, what is out of scope. Do not ask about choices the standards already make.
4. Record each answer as a numbered statement in the brief's `Appendix: Clarifications`. These statements are binding.
5. Repeat until no open question changes what gets built.

## 3. Spec Index

1. Draft the list of specs the brief needs, one per feature or cross-cutting concern (data model, authentication, each feature, the mobile app), in build order.
2. Write `docs/specs/README.md`: the spec table, then the execution order with Phase 1 (`SK-1` to `SK-6`, plus `SK-7` when iOS is in scope) followed by each spec's legs as they are written.
3. Show the owner the brief and the index. On approval, commit `[docs] - Project brief and spec index`.

## 4. Next

Run `docs/playbooks/walking-skeleton.md`. Specs for features are written with `docs/playbooks/write-a-spec.md` while or after the skeleton lands.
