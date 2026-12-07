# ADR-008: Which language and framework app-api uses

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

The backend is two services. `app-api` owns app data and serves the screens. `ai-service` owns model calls and the assistant's workflow. The two talk only over HTTP, so each can use its own language.

`ai-service` uses Python, where the AI tooling (LangChain, LangGraph, Langfuse) is most mature. `app-api` makes no model calls, so it can use the same language as the frontend. The project should practise with tools that enterprises use.

## Acceptance Criteria

- TypeScript on Node.js, the same language as the frontend.
- Open source and widely used in production by enterprises.
- Validates every request at the boundary.
- Produces an OpenAPI schema, so the frontend's API client is generated from it.
- Has a clear, standard structure for routes, services and data access.

## Considered Options

### Python with FastAPI

- Good: the same language and tooling as `ai-service`.
- Bad: doesn't meet the TypeScript criterion.

### NestJS on its default Express adapter

- Good: the most widely used structured Node.js framework in enterprises. MIT licence.
- Good: modules, dependency injection and a standard project layout, similar to Spring or .NET.
- Good: OpenAPI through `@nestjs/swagger`, and request validation through pipes.
- Good: Express works with almost every Node.js library, and most NestJS examples use it.
- Bad: more boilerplate and decorators than a plain framework, and more to learn up front.

### NestJS on the Fastify adapter

- Good: the same structure as above, with faster request handling.
- Bad: less common in enterprises, and some Express-only libraries don't work with it.

### Fastify on its own

- Good: fast, with schema-first validation and OpenAPI. An OpenJS Foundation project.
- Bad: no standard project structure or dependency injection, so each team builds its own.

### Express on its own

- Good: the most widely used Node.js web framework.
- Bad: no built-in validation, OpenAPI or structure. Each is added and wired by hand.

## Decision Outcome

`app-api` uses TypeScript with NestJS on its default Express adapter. `ai-service` uses Python with FastAPI.

- The frontend's API client is generated from `app-api`'s OpenAPI schema.
- The Fastify adapter can replace Express later if request handling becomes a bottleneck.
- The data access library is chosen separately ([ADR-009](adr-009-how-app-api-reaches-the-database.md)). It must support setting the current user in each transaction, so row-level security applies to every query ([ADR-002](adr-002-how-user-data-is-kept-apart.md)).
- The backend has two toolchains: Node.js tooling for `app-api`, shared with the frontend, and Python tooling for `ai-service`.
