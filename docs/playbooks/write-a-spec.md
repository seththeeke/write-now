# Playbook: Write a Spec

Status: Playbook.

## Steps

1. Read `docs/brief.md` with its Clarifications, `docs/specs/README.md`, every spec this one depends on, and the standards for the packages it touches.
2. List what the brief and existing specs leave open for this feature. Product decisions (behavior, data kept, limits users see, copy) go to the owner as questions, in one batch. Technical decisions come from the standards and the AWS service defaults (`docs/standards/aws.md` section 8); do not ask about them.
3. Record the owner's answers in the brief's Clarifications appendix when they bind more than this spec.
4. Write `docs/specs/<NN>-<name>.md` from `docs/templates/spec.md`. Every section states behavior; none lists options.
5. Each new external dependency gets a capability (`docs/playbooks/add-a-capability.md`), and the spec's local development section names its local implementation and fake.
6. Break the work into legs (`docs/standards/specs-and-legs.md` section 2), each with its tests in all three tiers.
7. Add the spec and its legs to `docs/specs/README.md` in execution order.
8. Run `npm run check` and fix every finding.
9. Show the owner the spec. On approval, set `Status: Approved, <date>` and commit `[docs] - <Spec title> spec`.

## Changing an Approved Spec

1. A change the owner asks for, or one a leg's implementation forces, edits the spec body to state the new design.
2. The change lands in the same commit as the code it describes, or before it when it changes scope.
