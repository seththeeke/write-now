# Playbook: Execute a Leg

Status: Playbook.

## Steps

1. Find the leg: the next unfinished row in `docs/specs/README.md`, or the leg the owner names.
2. Read its row and the spec sections it implements, the `README.md` of every package it touches, and the standards those packages follow.
3. Check the working tree: `git status` is clean, or holds only this leg's work. The previous leg is committed.
4. Implement the code and the tests the leg's row names, in all three tiers. Tests live where `docs/standards/testing.md` section 2 puts them.
5. Run the gates in every affected package (`docs/standards/definition-of-done.md`):
   `node scripts/run-packages.mjs build --only <packages>`, then `lint`, `test:coverage` and `test:functional`.
6. Fix until every gate passes. A failing gate changes the code, never the gate.
7. Update the spec: any decision the work changed goes into the body, and the leg gets a dated entry in `Appendix: Implementation Progress` with what was built and anything measured.
8. Run `npm run check`.
9. Commit: `[feat] - <LEG-ID>: <what the leg adds>`. Push only when the owner asks (`docs/playbooks/ship-and-verify.md`).
10. Report: what changed, each gate's result with numbers (tests run, lowest per-file coverage), and the next leg.

## When Something Does Not Fit

1. The leg cannot be built as the spec states: stop, describe the conflict, and propose the spec change.
2. The leg is larger than one reviewable commit: propose splitting it, with the new rows for the legs table.
3. A gate cannot run on this machine: finish what can run, and report the leg as partial with the gate named.
