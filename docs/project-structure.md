# Project Structure

Date: 2026-12-07

How the repository is laid out, and where each kind of code goes. How a request moves through the parts is in [architecture](architecture.html), and why each tool was chosen is in [tech stack](tech-stack.md).

## Top level

The repository is a monorepo. Each deployable app sits under `apps/`, and the config for everything the apps run on sits under `infra/`.

```text
apps/
  web/                React single-page app (pnpm)
  app-api/            NestJS service (pnpm)
  ai-service/         FastAPI service (uv)
infra/
  apisix/             API gateway routes and rate limits
  keycloak/           Dev realm export, imported when the container starts
  debezium/           Kafka Connect source and OpenSearch sink connector config
  observability/      OpenTelemetry Collector, Prometheus, Grafana, Tempo and Loki config
  terraform/          S3 and SQS resources in AWS
docs/
.github/workflows/    CI
docker-compose.yml    Starts the whole local stack
.env.example          Every environment variable, with a safe local value
package.json
pnpm-workspace.yaml   Lists apps/web and apps/app-api
```

- `web` and `app-api` share one pnpm workspace and one lockfile, since they share a language and tooling.
- `ai-service` is a separate uv project with its own lockfile. pnpm ignores it.
- Each app has its own `Dockerfile` and builds one image ([ADR-005](adrs/adr-005-how-settings-differ-between-environments.md)).
- Shared TypeScript code goes in a `packages/` folder, added only when two apps need the same code.

## Shared rules

These apply in every app.

- **Grouped by feature.** Everything for one feature lives in one folder, such as `meals/`. Code used by many features lives in `common/`.
- **Imports point inward.** Controllers call services, and services call repositories. A service never imports a controller.
- **Functional core, imperative shell.** Decisions and calculations live in a `rules` file of pure functions, with no database, network, framework or clock. The service is the shell: it gathers the inputs, calls the rules, and saves the result. A feature with no decisions to protect has no `rules` file.
- **The core stays pure by lint rule.** CI fails if a `rules` file imports a framework, an ORM, a Node.js built-in or a shell file.

## `apps/app-api`

```text
apps/app-api/
  Dockerfile
  package.json
  eslint.config.mjs       Lint rules, including the purity rule for `rules` files
  vitest.config.ts        Unit tests: `src/**/*.spec.ts`
  vitest.integration.config.ts  Integration tests: `test/**/*.test.ts`
  openapi.json            Generated from the code, committed, read by Orval
  prisma/
    schema/
      schema.prisma       Generator and datasource
      meals.prisma        One file per feature, holding that feature's tables
    migrations/           Prisma Migrate output, plus raw SQL for grants and row-level security
  prisma.config.ts        Where Prisma Migrate finds the schema and `DATABASE_DIRECT_URL`
  src/
    main.ts
    app.module.ts         Loads the validated settings and the feature modules
    feature-modules.ts    The modules that expose routes, shared with the OpenAPI generator
    configure-app.ts      Settings every entry point shares, such as the `api` route prefix
    api-docs.ts           Builds the OpenAPI document. Serves Swagger UI at `/api/docs` when `API_DOCS_ENABLED` is `true`
    common/
      auth/               Checks the Keycloak token on every request
      database/           Prisma client and the transaction helper that sets the current user
      config/             Reads and validates environment variables at start-up
      health/             /health/live and /health/ready
    meals/
      meals.module.ts
      meals.controller.ts Routes. Request in, response out
      meals.service.ts    Shell. Calls the repository, ai-service and the rules
      meals.rules.ts      Core. Pure nutrition maths and checks
      meals.repository.ts Prisma queries
      meals.rules.spec.ts Unit tests for the core
      dto/                Request and response shapes, which build the OpenAPI schema
    profile/
    targets/
    foods/
    bodyweight/
    cli/
      write-openapi.ts    Writes or checks `openapi.json` without starting the service
      import-foods.ts     Food data import: `full` loads every product, `daily` applies the day's changes
  test/                   Integration tests against a real Postgres
```

Every feature module follows the `meals/` shape. The NestJS CLI generates the module, controller and service files. The `rules` and `repository` files are added by hand.

The transaction helper in `common/database/` is the only code that sets the current user for row-level security ([ADR-009](adrs/adr-009-how-app-api-reaches-the-database.md)). Repositories run their queries inside it.

## `apps/ai-service`

```text
apps/ai-service/
  Dockerfile
  pyproject.toml
  uv.lock
  openapi.json            Generated from the code, committed, read by Orval
  alembic.ini
  alembic/                Migrations for ai-service's own schema
  src/ai_service/
    main.py
    common/
      auth/               Checks the Keycloak token on every request
      config/             pydantic-settings, validated at start-up
      database/           SQLAlchemy engine and session
      llm/                Model provider chosen by configuration (ADR-004)
    app_api_client/       OpenAPI Generator output. Generated, git-ignored, never edited by hand
    meal_parser/
      router.py           Routes
      service.py          Shell. Calls the model
      rules.py            Core. Pure checks on the parsed output
      schemas.py          Pydantic request, response and model output shapes
  tests/
```

The Python package follows the same rules as `app-api`, with `router.py` in place of the controller. The assistant arrives in Phase 3 as another feature folder.

## `apps/web`

```text
apps/web/
  Dockerfile              Local only. Builds the app, then serves it with unprivileged nginx
  nginx.conf              Serves index.html for unknown paths, and config.json uncached
  security-headers.conf   Headers on every response, including the Content Security Policy
  docker/
    40-write-config.sh    Writes config.json and the CSP from environment variables when the container starts
  package.json
  playwright.config.ts    End-to-end tests: `e2e/**/*.e2e.ts`, against the running stack
  orval.config.ts         Reads both services' openapi.json, and generates the client and MSW mock handlers
  .storybook/             Storybook config, with the providers and MSW mocks every story uses
  src/
    main.tsx              Loads config.json, then starts the app inside the sign-in provider
    app/                  Router, providers, sign-in setup and runtime config
    api/                  Orval output. Generated, git-ignored, never edited by hand
    features/
      today/
      meals/
      profile/
    components/           Shared UI built on React Aria
    lib/                  Shared pure helpers
    styles/               Tailwind entry stylesheet, and the design tokens as the Tailwind theme
  e2e/                    Playwright tests
```

The frontend holds no business rules, so feature folders contain screens, components and hooks only. Each component's stories sit next to it, as `Component.stories.tsx`.

Settings reach the browser through `/config.json`, which the local container writes when it starts and the deploy step writes in production ([deployment](deployment.md#frontend)). In production the build is served from S3 through CloudFront, so the nginx files only serve local runs ([deployment](deployment.md#frontend-in-production)). Nothing environment-specific is baked into the bundle. Unit tests are `src/**/*.spec.ts`, run by Vitest.

## `infra/apisix`

```text
infra/apisix/
  config.yaml             Standalone mode: routes come from a file, with no etcd and no Admin API
  apisix.yaml             Routes: `/api/*` to `app-api`, everything else to `web`
```

APISIX forwards paths unchanged. Its local port, and the other ports the stack publishes, are in [deployment](deployment.md#local-ports).

## The API contract

1. Each service builds its OpenAPI schema from its code and writes it to its own `openapi.json`.
2. The schema files are committed, so a change to the contract shows up in code review.
3. CI fails if a committed `openapi.json` differs from the one the code produces.
4. Orval generates the frontend client from both files. OpenAPI Generator generates `ai-service`'s `app-api` client from `apps/app-api/openapi.json`.

## Still to decide

| Area | When |
|---|---|
| Whether Terraform or a start-up script creates the local S3 and SQS resources | Phase 3 |
