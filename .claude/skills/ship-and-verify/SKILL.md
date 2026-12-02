---
name: ship-and-verify
description: Pushes committed legs after the owner confirms, follows the pipeline with scripts/watch-pipeline.mjs until Test is deployed and verified, and checks the change on the Test stage.
disable-model-invocation: true
---

Read `docs/playbooks/ship-and-verify.md` now and follow it. Run `node scripts/watch-pipeline.mjs --until Test` through the Monitor tool so progress streams.
