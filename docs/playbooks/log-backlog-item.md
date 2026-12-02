# Playbook: Log a Backlog Item

Status: Playbook.

The backlog is GitHub issues labelled `backlog` in `github.repository` from `blueprint.config.json`. The issue holds the full context; there is no local backlog file. Every `gh` command passes `--repo <owner/name>` explicitly.

## One-Time Setup

1. `gh --version`; when missing, `brew install gh`.
2. `gh auth status`; when signed out, the owner runs `gh auth login --web` (in Claude Code: `! gh auth login --web`). Never script this step.
3. `gh label list --repo <repo> --search backlog`; when missing, `gh label create backlog --repo <repo> --color 0E8A16 --description "Deferred work"`.

## Logging an Item

1. Search first: `gh issue list --repo <repo> --state all --label backlog --search "<keywords>"`. When an issue covers it, comment on that issue instead.
2. Draft a short, specific title and a body with what, why and where to look, enough for someone else to pick it up without this conversation.
3. Write the body to a temporary file and create the issue: `gh issue create --repo <repo> --title "<title>" --body-file <file> --label backlog`.
4. Report the issue URL.
