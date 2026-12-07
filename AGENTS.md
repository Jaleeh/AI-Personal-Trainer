## Before any work in this directory

1. Plans must go into the [`docs/plans/`](docs/plans/) and specs must go into [`docs/specs/`](docs/specs/)
2. Read the slice spec for what you're working on, under [`docs/specs/`](docs/specs/).
3. Skim the documents in the [README](README.md#documentation)'s Documentation table, starting with the [architecture](docs/architecture.html), which anchors the design.

**Paths in dated documents are as-of their date.** Everything under [`docs/specs/`](docs/specs/) and [`docs/plans/`](docs/plans/) is a record of a slice as it was designed and executed, so file paths there are whatever was true then — they aren't updated when the tree moves.

## Writing documentation

Documents describe the design as it is, for a developer new to the project. Git holds the history.

- **Don't narrate changes.** No "switched to", "replaced", "now", "no longer" or "Removed" markers. Rewrite the text so it reads as always true. Rejected options appear only in an ADR's Considered Options.
- **Committed ADRs are the exception.** They aren't rewritten; a new ADR supersedes them ([`docs/adrs/README.md`](docs/adrs/README.md)).
- **No emoji.** Use words, such as "(secret)", for markers and labels.
- **One topic, one home.** Link to the document that owns a topic instead of repeating it.
- **Read it through after editing.** It should flow top to bottom, with each term defined before use, and every link, requirement ID and ADR number should still match.

