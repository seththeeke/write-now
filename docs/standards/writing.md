# Writing

Status: Standard. Applies to every document, spec, runbook, README, comment and commit message.

## 1. Declarative

1. A document states what the system does or will do. It does not list options, narrate the history of a decision, or argue for a choice.
2. A reason is allowed in one clause when it stops a future regression: "Clients are built lazily, because a module-scope client crashed a Lambda at cold start."
3. When the owner decides something, the document changes to state the result. The decision record is the brief's Clarifications appendix, as numbered statements.
4. A spec has no open questions when its legs start. Questions go to the owner before the spec is written, and the answers become statements.
5. Present tense for behavior ("The API returns 404"), future tense only for planned work in a legs table.

| Not this | This |
|---|---|
| `We considered Jest but chose Vitest for speed.` | Every package tests with Vitest. |
| `Option A is DynamoDB, option B is Aurora.` | Orders are stored in DynamoDB table `Orders`. |
| `It might make sense to cache this.` | Responses are cached for 60 seconds. |
| `Claude's best guess, flag anything that should change.` | (Remove it. State the rule.) |

## 2. Mechanics

1. No emojis or icons, anywhere.
2. No em dashes or en dashes. Use a comma, colon, parentheses, a new sentence, or "to" for ranges.
3. Short sentences, plain words, active voice.
4. Specific values: names, paths, limits, numbers and units. "14 days", not "a couple of weeks".
5. Numbered sections and numbered rules, so other documents cite them: "`docs/standards/aws.md` section 5".
6. Tables for anything enumerable. Code, commands and paths in code spans or fenced blocks.
7. Every document starts with a `Status:` line.

## 3. Enforced Phrases

`npm run check` fails on these in Markdown prose (`scripts/doc-style.json`). Code spans and fenced blocks are not checked, which is how this list can quote them:

`considered and rejected`, `we considered`, `was considered`, `alternatives considered`, `pros and cons`, `trade-off`, `tradeoff`, `option a`, `option b`, `best guess`, `it's worth noting`, `it is worth noting`, `worth mentioning`, `needless to say`, `in conclusion`, `delve`, `seamless`, `game-changer`, `cutting-edge`, `as an ai`, `great question`, `i hope this helps`, `happy to help`, `feel free to`, `let's`.

Adding a phrase is a one-line change to `scripts/doc-style.json` and needs no approval. Removing one follows `docs/standards/enforcement.md` section 1.

## 4. Status Lines and Progress

1. `Status:` states the document's state and date: `Status: Draft, 2026-11-27`, `Status: Approved, 2026-11-28`, `Status: Built, 2026-12-04`.
2. Specs end with an `Appendix: Implementation Progress` that records, per leg, what was built and anything measured or learned, dated. The body still states the current design; the appendix is the log.
