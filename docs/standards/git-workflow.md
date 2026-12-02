# Git Workflow

Status: Standard.

## 1. Commits

1. Commit only when the owner asks or when executing a leg. One leg per commit.
2. Message format: `[<type>] - <LEG-ID>: <message>`, where type is `feat`, `bugfix`, `docs` or `chore`. Work outside a leg drops the leg id: `[chore] - Pin Node.js 22 in CI`.
3. The message body, when needed, says why in plain sentences.
4. Never commit secrets, `.env` files, `cdk.out/`, `coverage/`, `build/`, `.local/`, `Config/Local.xcconfig` or deploy output files.
5. `npm run setup` sets `core.hooksPath` to `.githooks`, so the pre-commit checks run on every commit.

## 2. Branches

1. `main` is what the pipeline deploys.
2. The owner, and an agent working with the owner in a session, may commit to `main` directly.
3. An agent running unattended works on a branch named `<agent>/<topic>`, opens a pull request, and never merges it.
4. Inside a git worktree, branch from `origin/main` (`git fetch origin && git checkout -b <branch> origin/main`). Never check out `main` inside a worktree.

## 3. Pushing

1. Pushing to `main` starts the pipeline when `pipeline.triggerOnPush` is true, so a push needs the owner's go-ahead.
2. Several committed legs may be pushed together. `docs/playbooks/ship-and-verify.md` covers the push and the checks after it.
