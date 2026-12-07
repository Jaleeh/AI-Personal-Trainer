# ADR-002: How user data is kept apart

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

The app is hosted for many users ([ADR-001](adr-001-who-uses-the-app-and-where-it-runs.md)), and holds health data: weight, diet, pregnancy status and injuries. One user must never see or change another user's data, at a scale of millions of users. A single missed filter in one query must not be enough to leak data.

## Acceptance Criteria

- Works for millions of users without a per-user cost in databases, schemas or indexes.
- A query that forgets to filter by user still returns no other user's rows.
- Shared reference data (foods, exercises, reference documents) is stored once.
- Works behind a connection pooler.

## Considered Options

### A database or schema per user

- Good: strongest separation.
- Bad: millions of databases or schemas cannot be migrated, backed up or pooled in practice.

### One shared schema, filtered by user in application code

Every user-owned table has a `user_id` column, and every query filters on it.

- Good: simple and scales well.
- Bad: one missed filter leaks data, and nothing catches it.

### One shared schema, filtered in code and enforced by the database

As above, plus PostgreSQL row-level security on every user-owned table. Each transaction sets the current user, and the database hides other users' rows even if a query forgets the filter.

- Good: scales the same as the previous option.
- Good: a missed filter returns nothing instead of leaking data.
- Bad: every transaction must set the current user, and migrations must add a policy to each new user-owned table.

## Decision Outcome

One shared schema, filtered in code and enforced by the database.

- Every user-owned row has a `user_id`, taken from the signed-in user's token, never from the request body.
- Row-level security policies on every user-owned table check `user_id` against the current user. The current user is set per transaction, so it works behind a transaction-mode connection pooler.
- The services connect as a database role that cannot bypass row-level security.
- Shared data (Open Food Facts, the exercise library, reference documents) has no `user_id` and is readable by every user. Custom foods, exercises and recipes belong to the user who made them.
- Search indexes are shared. Each user-owned document in OpenSearch carries `user_id`, and every query filters on it.
- `ai-service` stores chat history and paused workflows with a `user_id`, and only resumes a workflow for the user who started it.
