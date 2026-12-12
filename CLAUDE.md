@AGENTS.md

# Claude Code

Everything in `AGENTS.md` applies. This section lists only what is specific to Claude Code.

1. Skills in `.claude/skills/` are entry points to the playbooks in `docs/playbooks/`. Each skill names its playbook; read the playbook and follow it. The skill holds no rules of its own.
2. `.claude/settings.json` sets `AWS_PROFILE` and `AWS_REGION` for the session from `blueprint.config.json` (kept in step by `npm run configure`) and runs `scripts/guards/aws-profile-guard.py --agent` before every Bash command. Every `aws` command passes `--profile <aws.agentProfile>` (the read-only key); `cdk` and `sam` pass `--profile <aws.profile>`. A block from the guard means the command is wrong; fix the command. Never edit or bypass the guard.
3. Use the Monitor tool to run `node scripts/watch-pipeline.mjs` so pipeline progress streams as it happens.
