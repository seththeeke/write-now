# Playbook: Review Product

Status: Playbook. Used by any agent asked to review the product. Reviews only; edits nothing.

## 1. Scope

Review the feature, screen or area the caller names. Otherwise review the commits ahead of `origin/main` plus uncommitted work (`git log --oneline origin/main..HEAD`, `git diff origin/main...HEAD`, `git diff`). When there is nothing ahead, review the last five commits and say so.

## 2. How

1. Read the changed screens and their sibling screens, so consistency is judged against the real product, not only the diff.
2. Read `docs/brief.md` and the feature's spec. Do not propose what a spec already rules out; reference it instead.
3. When the local stack can run, look at the change in it (`npm run dev`) at desktop and phone widths.

## 3. Focus

1. Polish: where modest effort takes a feature from working to good.
2. Cohesion: spacing, type, controls, copy tone, empty, loading and error states, feedback patterns and navigation that differ from the rest of the product.
3. Consistency of capability: when a capability exists in one place (filters, units, permissions, offline handling), whether it belongs here too.
4. Mobile: touch targets, one-handed reach, safe areas, keyboard behavior.
5. Accessibility: keyboard paths, focus order, labels, contrast, reduced motion.
6. Edge cases users hit: a new user with no data, slow or failed AI answers, interrupted flows, long text.

## 4. Output

1. Summary: one or two sentences on what changed, from a user's point of view.
2. Must fix before shipping: anything confusing, broken-feeling or inconsistent enough to cost trust, with `path:line`.
3. Quick wins: small changes with clear user value, with `path:line` and the concrete change.
4. Bigger opportunities: one line each, worth a spec.
5. Cohesion notes: patterns that drifted, and the existing component or pattern to align with.
