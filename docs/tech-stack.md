# Tech Stack

Date: 2026-12-06

The app is a hosted service designed for millions of users ([ADR-001](adrs/adr-001-who-uses-the-app-and-where-it-runs.md)). A main goal of the project is to practise with tools used in industry, so the stack favours enterprise-standard choices that also run free on a laptop.

Four rules shape every choice:

- **Open source, used by enterprises.** Every tool is open source and run in production by large companies. Open-core tools whose free edition has stalled or needs an account are avoided.
- **Scale.** When a choice depends on scale, pick what a product with millions of users would need, and use it only where the workload calls for it.
- **One build everywhere.** Each service builds one container image that runs unchanged locally and in production, and the frontend is built once for every environment. Only environment variables differ ([ADR-005](adrs/adr-005-how-settings-differ-between-environments.md)).
- **Free locally.** Docker Compose runs the whole stack on a laptop with no cloud account. Production runs on AWS, and AWS-only services are emulated locally with AWS Emulator.

## Backend

| Area | Choice | Why |
|---|---|---|
| Language | TypeScript on Node.js for `app-api`, Python for `ai-service` | `app-api` shares a language with the frontend. `ai-service` uses Python, where the AI tooling is most mature ([ADR-008](adrs/adr-008-which-language-and-framework-app-api-uses.md)) |
| Web framework | NestJS on Express for `app-api`, FastAPI for `ai-service` | NestJS is the most widely used structured Node.js framework in enterprises, with request validation and an OpenAPI schema for the frontend. FastAPI gives async calls to the model, easy streaming of AI replies, Pydantic validation and an OpenAPI schema |
| Services | Two services: `app-api` and `ai-service` | `app-api` owns app data. `ai-service` owns model calls and the assistant's workflow state, and reaches app data only through `app-api`'s API. Each scales on its own: `ai-service` load follows model use, `app-api` load follows screen use |
| Settings | `@nestjs/config` with a Zod schema for `app-api`, pydantic-settings for `ai-service` | Each reads every setting from environment variables and checks it at start-up, so a missing or invalid value stops the service before it takes traffic |
| API gateway | Apache APISIX | One entry point for the browser, routing `/api/*` to `app-api` and `/ai/*` to `ai-service`, with per-user rate limits (NFR-17). An Apache Software Foundation project, fully open source with no paid tier. Runs from a config file in Docker Compose and as a Kubernetes ingress controller. Kong's open-source edition stops at version 3.9, so it doesn't meet the open-source rule |
| Sign-in | Keycloak, over OpenID Connect | Free, self-hosted and an open standard, so a managed provider can replace it through configuration ([ADR-003](adrs/adr-003-how-users-sign-in.md)) |
| Token checks in `app-api` | `@nestjs/authentication` | NestJS's own authentication package, with no dependencies beyond NestJS itself (needs NestJS 12). Checks each request's access token against the issuer's public keys (JWKS), using only the issuer URL and audience from configuration, so it works with any OpenID Connect provider. Passport with `passport-jwt` is more widespread, but `passport-jwt` has had no release since 2022. `nest-keycloak-connect` only works with Keycloak and depends on `keycloak-connect`, which is deprecated |
| Token checks in `ai-service` | PyJWT, with its JWKS client | The most widely used Python JWT library. MIT licence. Checks each token against the issuer's public keys, using the same issuer URL and audience settings as `app-api` |
| Database | PostgreSQL, with row-level security. Amazon RDS for PostgreSQL in production | The industry-standard relational database. RDS runs the same PostgreSQL, with AWS handling backups, failover and patching. Row-level security makes the database itself keep each user's data apart ([ADR-002](adrs/adr-002-how-user-data-is-kept-apart.md)) |
| Connection pooler | PgBouncer, in transaction mode | The most widely used Postgres pooler in production. ISC licence, actively maintained. Runs as the same container locally and on Kubernetes. The current user is set per transaction, so row-level security works in transaction mode ([ADR-002](adrs/adr-002-how-user-data-is-kept-apart.md)). Supports prepared statements in transaction mode. RDS Proxy is AWS-only and paid, and PgCat is no longer maintained |
| Food data | Open Food Facts, imported into Postgres for the countries set in configuration | No API rate limits, and search terms never leave the service |
| Food data import | A command-line script in `app-api`, with `commander` for its commands | `app-api` owns the food tables, so the import reuses its settings, database code and image, and no other service writes to them. `commander` is the most widely used Node.js CLI library and has no dependencies |
| Search | OpenSearch. Amazon OpenSearch Service in production | Widely used search engine. Covers food search and, from Phase 3, vector search over the reference documents. Amazon OpenSearch Service runs the same OpenSearch, with AWS handling the cluster |
| Keeping search up to date | Debezium + Kafka (KRaft mode), Kafka Connect, OpenSearch sink connector. Amazon MSK and MSK Connect in production | Industry-standard change data capture. Postgres stays the source of truth, and OpenSearch is updated from its change stream |
| Data access | `app-api`: Prisma. `ai-service`: SQLAlchemy 2.0 | Prisma is one of the most widely used Node.js ORMs. Prisma 7's schema can't declare row-level security, so enabling and forcing it, its policies and grants are SQL in migrations. Each transaction sets the current user, so row-level security applies to every query ([ADR-002](adrs/adr-002-how-user-data-is-kept-apart.md), [ADR-009](adrs/adr-009-how-app-api-reaches-the-database.md)). SQLAlchemy is the standard Python ORM: typed, with async support |
| Migrations | `app-api`: Prisma Migrate. `ai-service`: Alembic | Each service migrates its own schema with the standard tool for its ORM |
| `app-api` client in `ai-service` | OpenAPI Generator, `python` generator with the `httpx` library | The most widely used OpenAPI generator in enterprises. Apache 2.0 licence. Generates an async client with Pydantic v2 models, the same model library as FastAPI and LangChain, so assistant tools use the models directly. Runs on Java, so it runs from its Docker image. openapi-python-client generates cleaner code, but its models use attrs, a second model library |
| AWS services | S3 (reference documents) and SQS (the meal plan job queue, from Phase 5) | Reached through the AWS SDK. Locally the endpoint points at AWS Emulator, in production at AWS |
| Local AWS emulation | AWS Emulator | AWS's own open-source emulator, with no account needed. Covers S3 and SQS, including dead-letter queues. LocalStack needs an account and isn't open source ([ADR-007](adrs/adr-007-how-aws-services-are-emulated-locally.md)) |
| Infrastructure as code | Terraform | The most widely used IaC tool. Creates the S3 and SQS resources in AWS |
| Tooling | `app-api`: pnpm, ESLint, Prettier, Vitest. `ai-service`: uv, Ruff, mypy, pytest | Package management, linting and formatting, type checking, tests. `app-api` uses the same tools as the frontend |

## AI

| Area | Choice | Why |
|---|---|---|
| Model provider | Ollama, Anthropic or OpenAI, chosen by configuration | Switched with environment variables alone (NFR-5, [ADR-004](adrs/adr-004-how-the-ai-model-provider-is-chosen.md)) |
| Model serving | Ollama locally, vLLM in production | Ollama runs on a Mac. vLLM is the open-source standard for serving many users on shared GPUs, and its OpenAI-compatible API means `ai-service` reaches it as the OpenAI provider with a different base URL ([ADR-006](adrs/adr-006-how-self-hosted-models-are-served-in-production.md)) |
| AI framework | LangChain / LangGraph | The most widely adopted framework. Covers structured output, tool calling, RAG and agents, with one model interface across providers |
| Tracing and evals | Langfuse, self-hosted | Open source and runs in our own infrastructure, so trace data stays there (NFR-3). Integrates with LangChain, and records token use per user (NFR-4) |

## Frontend

| Area | Choice | Why |
|---|---|---|
| Language | React + TypeScript | Project constraint |
| Build tool | Vite | A single-page app with a fast dev server. All backend calls go through the API gateway on the same origin |
| Routing | React Router | The most widely used React router |
| Sign-in | oidc-client-ts with react-oidc-context | Certified OpenID Connect client. Handles the authorisation code flow with PKCE and token refresh |
| Hosting | S3 and CloudFront in production. An nginx container locally | CloudFront scales on its own, serves users from nearby locations, and needs no frontend pods. S3 and CloudFront can't run on a laptop, so nginx serves the same build in Docker Compose ([ADR-005](adrs/adr-005-how-settings-differ-between-environments.md), [deployment](deployment.md#frontend-in-production)) |
| Runtime config | `/config.json`, written by the local container when it starts, and by the deploy step in production | Lets one frontend build run in every environment ([ADR-005](adrs/adr-005-how-settings-differ-between-environments.md)) |
| Server data | TanStack Query | Caching and refetching, so screens update straight away when data changes (FR-24) |
| API client | Orval, generating from the services' OpenAPI schemas | Frontend types always match the backend. Generates TanStack Query hooks and Zod schemas, so the OpenAPI schema is the one source of truth for request and response shapes. Language-neutral, so `ai-service` can generate a client from the same schemas |
| Styling | Tailwind CSS 4, through its Vite plugin | Utility-first styling. The design tokens are the Tailwind theme, declared in CSS, so the palette has one source. Mobile-first by default (NFR-11). The tokens and look are in [UI style](design/ui-style.md) |
| Components | React Aria | Unstyled components with strong accessibility, which supports WCAG 2.2 AA (NFR-12) |
| Forms | React Hook Form + Zod | Form state and client-side validation |
| Charts | Recharts | A widely used React chart library that's easy to theme |
| Component workshop | Storybook, with the accessibility and Vitest add-ons | The most widely used tool for building UI components on their own, with every state one click apart and no backend running. The accessibility add-on checks each story against WCAG (NFR-12), and the Vitest add-on runs each story as a component test. API responses come from MSW mock handlers that Orval generates from the OpenAPI schemas |
| Tooling | pnpm, ESLint, Prettier | Package management, linting and formatting |
| Tests | Vitest, Testing Library, Playwright | Unit tests, component tests, and end-to-end and accessibility checks |

## Delivery

| Area | Choice | Why |
|---|---|---|
| Containers | One Dockerfile per service, and one for the frontend | A service's image runs unchanged in Docker Compose and Kubernetes. The frontend image runs only in Docker Compose |
| Local environment | Docker Compose | Starts the gateway, Keycloak, both services, the frontend, Postgres, PgBouncer, OpenSearch, Kafka, Kafka Connect, Langfuse, AWS Emulator and the observability stack with one command |
| CI | GitHub Actions | Runs linting, type checks, tests and eval suites, then builds and publishes the images and the frontend build |
| Observability | OpenTelemetry, with the Collector, Prometheus, Grafana, Tempo and Loki | The open-source standard. Services send traces, metrics and logs over OpenTelemetry. The Collector routes them to Prometheus (metrics), Tempo (traces) and Loki (logs), and Grafana shows all three. Langfuse still holds AI traces |
| Production | Kubernetes for the services, S3 and CloudFront for the frontend | Kubernetes is set up in a separate project. This repository provides the images, the frontend build, the list of environment variables, and health check endpoints |

## Still to decide

| Area | When |
|---|---|
| Production model, and GPU sizing for vLLM | Before launch, with the Kubernetes project |
| Embedding model for document search | Phase 3 |
| Container registry (Harbor is the open-source option) | With the Kubernetes project |
| Which project creates the frontend's S3 bucket and CloudFront distribution, and which pipeline runs the frontend deploy step | With the Kubernetes project |
| Whether Terraform can create the local S3 and SQS resources in AWS Emulator, or a start-up script does it | Phase 3 |

## Notes

- On macOS, run Ollama on the host, not in Docker. Inside Docker it can't use the GPU and is much slower. Containers reach it at `http://host.docker.internal:11434`. In production, vLLM on GPU nodes or a cloud provider takes its place. Only the model environment variables change.
- Langfuse stores its own data separately from the app database.
- OpenSearch, Kafka and Kafka Connect all run on the JVM. A laptop running the full stack needs enough memory for them alongside the local model.
- Every backing service is reached by a URL from configuration, so the code never knows whether it runs in a container or as a managed service. Locally, Postgres, OpenSearch and Kafka run as containers. In production, AWS runs them as Amazon RDS, Amazon OpenSearch Service and Amazon MSK. The other backing services run in the cluster.
