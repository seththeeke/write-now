# Playbook: Ship and Verify

Status: Playbook. Pushes committed legs and follows them through the pipeline to a verified Test stage.

## Steps

1. Gates: every affected package passes the definition of done in this session (`docs/standards/definition-of-done.md`), and `npm run check` passes.
2. Commits: every leg is committed by itself (`docs/standards/git-workflow.md`). Show the owner `git log --oneline origin/<branch>..HEAD`.
3. Confirm: pushing starts the pipeline, which deploys to Test and then Prod. Push only after the owner confirms, in this session, for this push.
4. Push: `git push origin <branch>`. When `pipeline.triggerOnPush` is false, start it: `aws codepipeline start-pipeline-execution --name <ProjectName> --profile <profile>`.
5. Follow: run `node scripts/watch-pipeline.mjs --until Test` (in Claude Code, through the Monitor tool) and report each stage change as it happens.
6. On failure: find the failed action (`aws codepipeline get-pipeline-state --name <ProjectName> --profile <profile>`), read its CodeBuild log, report the cause, fix it as a new commit, and return to step 1.
7. Verify: once `Test` succeeds, check the change itself on the Test stage: the routes and pages it touched, the stack outputs it changed. Report the real results.
8. Prod: the pipeline continues to Prod after VerifyTest passes. Watch it with `--until Prod` when the owner asks. Never run a mutating command against Prod as part of this playbook.
