# Architectural Decision Records (ADRs)

These ADRs record architectural decisions: each is a short, self-contained record of one decision, the options weighed, and why we chose as we did. They exist to steer implementation, keep it consistent, and serve as a defensible audit trail that the design was reasoned through.

ADRs are added as decisions warrant one; this index is not a complete catalogue of every choice the project has made — the slice specs in [`../specs/`](../specs/) carry the rest.

An accepted ADR is not rewritten. When a decision changes, a new ADR supersedes it, and the old one's status points to the new one.

## Format

Each ADR is a sequentially-numbered file, `adr-{number}-{title-kebab-case}.md`, following this template:

```
# ADR-{nnn}: {title}

Date: {yyyy-mm-dd}

Status: Accepted | Superseded by ADR-{nnn}

## Context and Problem Statement
What we need to make a decision about and why

## Acceptance Criteria
Any proposed solution must meet these criteria, otherwise it is an invalid solution

## Considered Options
A list of possible solutions with their pros and cons

## Decision Outcome
Which solution was chosen and why
```

## Index

| ADR | Title | Status | Date |
|---|---|---|---|
| [ADR-001](adr-001-who-uses-the-app-and-where-it-runs.md) | Who uses the app and where it runs | Accepted | 2026-12-06 |
| [ADR-002](adr-002-how-user-data-is-kept-apart.md) | How user data is kept apart | Accepted | 2026-12-06 |
| [ADR-003](adr-003-how-users-sign-in.md) | How users sign in | Accepted | 2026-12-06 |
| [ADR-004](adr-004-how-the-ai-model-provider-is-chosen.md) | How the AI model provider is chosen | Accepted | 2026-12-06 |
| [ADR-005](adr-005-how-settings-differ-between-environments.md) | How settings differ between environments | Accepted | 2026-12-06 |
| [ADR-006](adr-006-how-self-hosted-models-are-served-in-production.md) | How self-hosted models are served in production | Accepted | 2026-12-06 |
| [ADR-007](adr-007-how-aws-services-are-emulated-locally.md) | How AWS services are emulated locally | Accepted | 2026-12-06 |
| [ADR-008](adr-008-which-language-and-framework-app-api-uses.md) | Which language and framework app-api uses | Accepted | 2026-12-06 |
| [ADR-009](adr-009-how-app-api-reaches-the-database.md) | How app-api reaches the database | Accepted | 2026-12-06 |

## Key considerations

- An ADR is short and concise.
- No code samples — it is about the decision, not the implementation.
- Titles describe what is being decided, not the decision reached, and avoid naming specific technologies where possible.
