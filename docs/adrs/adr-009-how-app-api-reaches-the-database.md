# ADR-009: How app-api reaches the database

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

`app-api` is written in TypeScript with NestJS ([ADR-008](adr-008-which-language-and-framework-app-api-uses.md)) and is the only service that writes app data to PostgreSQL. Every user-owned table uses row-level security, and each transaction sets the current user so the database hides other users' rows ([ADR-002](adr-002-how-user-data-is-kept-apart.md)). `app-api` needs a data access library and a migration tool that support this.

## Acceptance Criteria

- Open source and widely used in production by enterprises.
- Typed queries in TypeScript.
- Can set the current user inside each transaction, so it works behind a transaction-mode connection pooler.
- Migrations can create row-level security policies, roles and grants.
- Works with NestJS.

## Considered Options

### Prisma

- Good: one of the two most downloaded Node.js ORMs, with a long production record. Apache 2.0 licence.
- Good: Prisma Migrate generates the migrations from the schema, and a migration can carry raw SQL.
- Good: NestJS documents how to use it.
- Bad: the current user is set by hand, with `set_config` inside a transaction.
- Bad: Prisma 7's schema can't declare row-level security, so enabling and forcing it, its policies and grants are raw SQL in migrations. Prisma 8 adds policies to the schema, but isn't final yet.

### MikroORM

- Good: built-in row-level security, with the current user set per request and scoped to the transaction by default. MIT licence, with an official NestJS package.
- Bad: far less widely used, so it does less for practising with common industry tools.

### Drizzle

- Good: the most downloaded Node.js ORM today, growing fast. Declares row-level security policies in its schema. Apache 2.0 licence.
- Bad: shorter production record, parts still before 1.0, and no official NestJS package. The current user is set by hand.

### TypeORM

- Good: long used with NestJS, with an official NestJS package. MIT licence.
- Bad: no support for declaring row-level security, so every policy is hand-written SQL.
- Bad: maintenance slowed for several years before version 1.0 in 2026.

## Decision Outcome

Prisma, with Prisma Migrate for `app-api`'s schema.

- One shared helper opens each request's transaction and sets the current user with `set_config`, scoped to the transaction. Services never set it themselves.
- If the current user is not set, the policies match no rows, so a mistake returns nothing instead of leaking data.
- Migrations add raw SQL for row-level security (enabling it, forcing it so the table owner can't bypass it, and its policies) and grants, because Prisma 7's schema can't declare them.
- Once Prisma 8.0.0 is final, policies may move into the Prisma schema. Forcing row-level security and grants stay in SQL.
- `ai-service` keeps its own schema, using SQLAlchemy and Alembic.
