# Phase 1, step 1: skeleton implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One `docker compose up` starts Postgres, PgBouncer, Keycloak, Mailpit, APISIX, `app-api` and `web`. A member can sign up with consent, sign in and sign out, and `app-api` refuses any request without a valid token that carries consent.

**Architecture:** `app-api` is a NestJS service with environment-only settings, health checks, a global token guard and a database helper that sets the current user per transaction. Roles are created by the Postgres container locally; Prisma migrations only grant rights. `web` is a Vite React app served by nginx, which writes `/config.json` from environment variables when the container starts. APISIX is the only entry point for the browser.

**Tech Stack:** Node.js (active LTS), pnpm, NestJS 12 on Express, `@nestjs/authentication`, `@nestjs/config` with Zod, Prisma, Vitest, Testcontainers, PostgreSQL, PgBouncer (`edoburu/pgbouncer`), Keycloak, Mailpit, Apache APISIX (standalone YAML mode), React, Vite, oidc-client-ts with react-oidc-context, Playwright.

**Spec:** [Phase 1 spec](../specs/2026-12-07-phase-1-meal-logging.md). This plan covers build step 1. Steps 2 to 8 each get their own plan in `docs/plans/` when they start.

## Global Constraints

- Every setting is an environment variable, validated at start-up; a missing or invalid one stops the service with the variable's name in the error. Each new variable goes into `.env.example` and [deployment](../deployment.md) in the same task.
- No code checks which environment it runs in.
- `app-api` listens on port `8000`. Routes are under the global prefix `api`, except `/health/live` and `/health/ready`.
- The user ID is the token's `sub`. The consent claim is `health_data_consent_at`. A token without it gets `403`.
- Current-user setting name: `app.current_user_id`, set with `set_config(..., true)` so it lasts for one transaction only.
- User-owned tables (from step 2) use `user_id text not null` and the policy `user_id = current_setting('app.current_user_id', true)` for both `USING` and `WITH CHECK`, with `FORCE ROW LEVEL SECURITY`.
- Roles: `app_owner` (owns tables, used only by migrations through `DATABASE_DIRECT_URL`), `app_api` (runtime, through `DATABASE_URL`, no `BYPASSRLS`, not an owner).
- `rules` files import no framework, ORM, Node.js built-in or shell file. ESLint enforces it.
- Tests: Vitest. Unit tests in `src/**/*.spec.ts`; integration tests in `test/**/*.test.ts` against real Postgres and PgBouncer. Mock only out-of-process systems we don't own; never the database. Test names describe behaviour in plain English. One act per test, no branching in tests. Before committing, keep only tests that meet `~/.claude/rules/ecc/common/testing.md` ("Earn its place").
- Commits use the `/create-commit` skill, and only once the user has said to commit.
- Docs follow AGENTS.md: no change narration, no emoji, one topic per home.
- Local URLs: app `http://localhost:9080` (APISIX), Keycloak `http://localhost:8080`, Mailpit UI and API `http://localhost:8025`.

## Review Focus

1. **Keycloak is recreated and its signing keys change.** A fresh container generates new keys. `app-api` must accept tokens signed with the new key without a restart. Test in Task 4.
2. **Current user leaking across pooled connections.** PgBouncer reuses server connections. A transaction with no user set must see no current user, even right after another user's transaction on the same connection. Test in Task 3.
3. **Issuer host mismatch.** The browser signs in at `localhost:8080`, while containers fetch keys from `keycloak:8080`. Tokens must carry the `localhost` issuer and still be checked against keys fetched from `keycloak`. Test in Task 4 (issuer and JWKS URLs differ in the test).
4. **Sign-up without ticking consent.** The form must refuse, and no user may exist afterwards. Test in Task 6.
5. **Missing or malformed setting.** A missing `OIDC_AUDIENCE`, or a `DATABASE_URL` that isn't a URL, must stop `app-api` at start-up and name the variable. Test in Task 2.

---

### Task 1: Workspace and database containers

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `.nvmrc`, `.gitignore`, `.env.example`, `docker-compose.yml`
- Create: `infra/postgres/init/01-roles.sh`

**Interfaces:**
- Produces: Compose services `postgres` (port 5432, `wal_level=logical`) and `pgbouncer` (port 6432, transaction mode). Roles `app_owner` and `app_api` in database `app`, with schema `public` owned by `app_owner`.

- [ ] **Step 1: Create the workspace files**

`pnpm-workspace.yaml` lists `apps/web` and `apps/app-api`. `.nvmrc` pins the Node.js active LTS major. `.gitignore` covers `node_modules`, `dist`, `.env`, `apps/web/src/api`, `apps/ai-service/src/ai_service/app_api_client`.

- [ ] **Step 2: Write `infra/postgres/init/01-roles.sh`**

A POSIX `sh` script run by the Postgres image on first start. It creates `app_owner` and `app_api` with `LOGIN` and passwords from `APP_OWNER_PASSWORD` and `APP_API_PASSWORD`, makes `app_owner` the owner of schema `public`, grants `USAGE` on it to `app_api`, and exits non-zero if either variable is empty. Production roles are created by the infrastructure project, not this script.

- [ ] **Step 3: Add `postgres` and `pgbouncer` to `docker-compose.yml`**

`postgres` runs with `-c wal_level=logical`, mounts `infra/postgres/init/`, and has a `pg_isready` health check. `pgbouncer` uses `edoburu/pgbouncer` with `POOL_MODE=transaction` and `AUTH_TYPE=scram-sha-256`, and depends on a healthy `postgres`.

- [ ] **Step 4: Add the local-only variables to `.env.example`**

`POSTGRES_PASSWORD`, `APP_OWNER_PASSWORD`, `APP_API_PASSWORD`, each with a safe local value, under a "Local only" heading.

- [ ] **Step 5: Verify**

Run: `cp .env.example .env && docker compose up -d postgres pgbouncer && docker compose exec postgres psql -U app_api -h pgbouncer -p 6432 -d app -c 'select current_user'`
Expected: one row, `app_api`.

- [ ] **Step 6: Commit** (with the user's go-ahead, through `/create-commit`)

---

### Task 2: `app-api` scaffold, settings and health checks

**Files:**
- Create: `apps/app-api/` (NestJS CLI output), `apps/app-api/Dockerfile`, `apps/app-api/eslint.config.mjs`, `apps/app-api/vitest.config.ts`
- Create: `apps/app-api/src/common/config/config.ts`, `config.spec.ts`
- Create: `apps/app-api/src/common/health/health.controller.ts`
- Create: `apps/app-api/src/cli/write-openapi.ts`, `apps/app-api/openapi.json`
- Test: `apps/app-api/test/health.test.ts`
- Modify: `docker-compose.yml`, `.env.example`, `docs/deployment.md`

**Interfaces:**
- Produces: `type Config = { databaseUrl: string; oidcIssuerUrl: string; oidcJwksUrl: string; oidcAudience: string; logLevel: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' }`
- Produces: `parseConfig(env: Record<string, string | undefined>): Config`, throwing an `Error` whose message lists every invalid variable by name.
- Produces: `type DatabaseHealth = { isReachable(): Promise<boolean> }`, injected into the health controller. Task 3 implements it.
- Produces: `pnpm` scripts in `apps/app-api`: `test`, `test:integration`, `lint`, `typecheck`, `openapi:write`, `openapi:check`.

- [ ] **Step 1: Write the failing config tests in `config.spec.ts`**

```ts
test('reads every setting from the environment', () => {
  const env = createEnv()
  expect(parseConfig(env)).toEqual({
    databaseUrl: 'postgresql://app_api:pw@pgbouncer:6432/app',
    oidcIssuerUrl: 'http://localhost:8080/realms/trainer',
    oidcJwksUrl: 'http://keycloak:8080/realms/trainer/protocol/openid-connect/certs',
    oidcAudience: 'trainer-api',
    logLevel: 'INFO',
  })
})

test('names a missing audience', () => {
  const env = createEnv({ OIDC_AUDIENCE: undefined })
  expect(() => parseConfig(env)).toThrow(/OIDC_AUDIENCE/)
})

test('names a database URL that is not a URL', () => {
  const env = createEnv({ DATABASE_URL: 'not a url' })
  expect(() => parseConfig(env)).toThrow(/DATABASE_URL/)
})
```

`createEnv(overrides)` is a factory in the spec file returning the five variables with the values above.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter app-api test`
Expected: FAIL, `parseConfig` not defined.

- [ ] **Step 3: Implement `parseConfig` with a Zod schema, and wire it into `ConfigModule.forRoot({ validate })`**

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter app-api test`
Expected: PASS.

- [ ] **Step 5: Write the failing health tests in `test/health.test.ts`**

- `liveness answers 200 while the process runs`: `GET /health/live` returns 200.
- `readiness answers 503 when the database can't be reached`: the app is built with a `DatabaseHealth` whose `isReachable` resolves `false`; `GET /health/ready` returns 503.

Task 3 adds the real-database case.

- [ ] **Step 6: Implement `HealthController`**

`/health/live` returns 200. `/health/ready` returns 200 when `DatabaseHealth.isReachable()` is true and 503 otherwise. Both are excluded from the `api` prefix.

- [ ] **Step 7: Add the purity lint rule**

In `eslint.config.mjs`, for `src/**/*.rules.ts`: `no-restricted-imports` with patterns `@nestjs/*`, `@prisma/*`, `node:*`, `**/*.service`, `**/*.repository`, `**/*.controller`.

Verify: create `src/common/probe.rules.ts` importing `@nestjs/common`, run `pnpm --filter app-api lint`, expect an error naming the import, then delete the file.

- [ ] **Step 8: Add the OpenAPI scripts**

`openapi:write` runs `src/cli/write-openapi.ts`, which builds the OpenAPI document with `@nestjs/swagger` without connecting to the database or Keycloak, and writes `openapi.json`. `openapi:check` writes the same to a temporary file and fails if it differs from the committed one.

Verify: `pnpm --filter app-api openapi:write && pnpm --filter app-api openapi:check` exits 0.

- [ ] **Step 9: Add `app-api` and a one-off `migrate` service to Compose**

`app-api` builds from `apps/app-api/Dockerfile`, reads `.env`, and depends on `migrate` completing successfully. `migrate` uses the same image and runs `pnpm migrate` (added in Task 3). Add `DATABASE_URL`, `DATABASE_DIRECT_URL`, `OIDC_ISSUER_URL`, `OIDC_JWKS_URL`, `OIDC_AUDIENCE`, `LOG_LEVEL` to `.env.example`. In [deployment](../deployment.md), set `DATABASE_DIRECT_URL`'s local value to the `app_owner` user and mark `OTEL_EXPORTER_OTLP_ENDPOINT` "From Phase 2".

- [ ] **Step 10: Run the health tests**

Run: `pnpm --filter app-api test:integration -- health`
Expected: PASS.

- [ ] **Step 11: Commit** (with the user's go-ahead)

---

### Task 3: Migrations, grants and the current-user helper

**Files:**
- Create: `apps/app-api/prisma/schema.prisma`, `apps/app-api/prisma/migrations/0001_grants/migration.sql`
- Create: `apps/app-api/src/common/database/database.module.ts`, `prisma.service.ts`, `with-user.ts`
- Create: `apps/app-api/test/support/database.ts`
- Test: `apps/app-api/test/learning/prisma.test.ts`, `apps/app-api/test/database.test.ts`

**Interfaces:**
- Consumes: `DatabaseHealth` (Task 2).
- Produces: `PrismaService`, which extends the Prisma client and implements `DatabaseHealth` with `select 1`.
- Produces: `withUser<T>(prisma: PrismaService, userId: string, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T>`. The only code that sets `app.current_user_id`.
- Produces: `startDatabase(): Promise<TestDatabase>` with `TestDatabase = { appApiUrl: string; ownerUrl: string; stop(): Promise<void> }`. It starts Postgres and PgBouncer with Testcontainers, runs `01-roles.sh`, and applies migrations as `app_owner`. Later plans use it for every integration test.
- Produces: `pnpm migrate`, which runs `prisma migrate deploy` with `DATABASE_DIRECT_URL`.

- [ ] **Step 1: Write the learning tests in `test/learning/prisma.test.ts`**

They pin how the installed Prisma version behaves, against `startDatabase()`:
- `declares a row-level security policy in the schema`: a scratch model declared with the version's row-level security syntax produces a migration containing `CREATE POLICY` and `FORCE ROW LEVEL SECURITY`. If the version can't declare it, the test pins that the policy needs raw SQL in the migration, and step 2's plan uses raw SQL.
- `runs an interactive transaction through PgBouncer in transaction mode`: `$transaction(async tx => tx.$queryRaw\`select 1\`)` succeeds through `appApiUrl`.

- [ ] **Step 2: Run them and fix each test to match real behaviour**

Run: `pnpm --filter app-api test:integration -- learning/prisma`
Expected: PASS, with each test name stating the behaviour found.

- [ ] **Step 3: Write the grants migration**

`0001_grants/migration.sql`: `ALTER DEFAULT PRIVILEGES FOR ROLE app_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_api;` and the same for sequences with `USAGE, SELECT`.

- [ ] **Step 4: Write the failing helper tests in `test/database.test.ts`**

```ts
test('sets the current user for the length of one transaction', async () => {
  const seen = await withUser(prisma, 'user-a', tx => readCurrentUser(tx))
  expect(seen).toBe('user-a')
})

test('leaves no current user on the next transaction of a pooled connection', async () => {
  await withUser(prisma, 'user-a', tx => readCurrentUser(tx))
  const seen = await prisma.$transaction(tx => readCurrentUser(tx))
  expect(seen).toBe('')
})

test('runs as a role that cannot bypass row-level security', async () => {
  const [role] = await prisma.$queryRaw<{ rolbypassrls: boolean }[]>`select rolbypassrls from pg_roles where rolname = current_user`
  expect(role.rolbypassrls).toBe(false)
})

test('reports ready when the database can be reached', async () => {
  expect(await prisma.isReachable()).toBe(true)
})
```

`prisma` is a `PrismaService` connected to `appApiUrl` with a pool size of 1, and PgBouncer's pool for the test is also 1, so the second test reuses the first one's server connection. `readCurrentUser(tx)` is a helper in the test file that reads `current_setting('app.current_user_id', true)` and returns `''` for null.

- [ ] **Step 5: Run them to see them fail**

Run: `pnpm --filter app-api test:integration -- database`
Expected: FAIL, `withUser` not defined.

- [ ] **Step 6: Implement `PrismaService` and `withUser`**

`withUser` opens `prisma.$transaction`, runs `select set_config('app.current_user_id', ${userId}, true)` as a parameterised query, then returns `work(tx)`.

- [ ] **Step 7: Run them to see them pass**

Run: `pnpm --filter app-api test:integration -- database`
Expected: PASS.

- [ ] **Step 8: Commit** (with the user's go-ahead)

---

### Task 4: Token checks and consent

**Files:**
- Create: `apps/app-api/src/common/auth/auth.module.ts`, `token.guard.ts`, `public.decorator.ts`, `current-user.decorator.ts`
- Create: `apps/app-api/test/support/tokens.ts`
- Test: `apps/app-api/test/learning/nestjs-authentication.test.ts`, `apps/app-api/test/auth.test.ts`

**Interfaces:**
- Consumes: `Config` (Task 2).
- Produces: `type AuthUser = { id: string }`.
- Produces: `@CurrentUser()` parameter decorator giving `AuthUser`, and `@Public()` for routes that need no token (health checks only).
- Produces: a global guard. No token or an invalid one gives 401; a valid token without `health_data_consent_at` gives 403.
- Produces: `startIssuer(): Promise<TestIssuer>` with `TestIssuer = { issuerUrl: string; jwksUrl: string; signToken(claims: Record<string, unknown>): Promise<string>; rotateKey(): Promise<void>; stop(): Promise<void> }`. It serves a JWKS from a local HTTP server, with keys made by `jose`. `issuerUrl` uses a different host name from `jwksUrl`. `signToken` fills `iss`, `aud`, `exp`, `sub` and `health_data_consent_at` with valid defaults that `claims` overrides. Later plans use it to sign test tokens.

- [ ] **Step 1: Write the learning tests for `@nestjs/authentication`**

Against `startIssuer()`, pin: how the library takes an issuer URL, a separate JWKS URL and an audience; where the verified claims appear on the request; and that a token signed with an unknown `kid` makes it fetch the JWKS again.

- [ ] **Step 2: Run them and fix each test to match real behaviour**

Run: `pnpm --filter app-api test:integration -- learning/nestjs-authentication`
Expected: PASS.

- [ ] **Step 3: Write the failing guard tests in `test/auth.test.ts`**

The test app adds a probe controller at `GET /api/probe` that returns `@CurrentUser()`.

- `rejects a request with no token`: 401.
- `rejects a token from another issuer`: 401.
- `rejects a token for another audience`: 401.
- `rejects an expired token`: 401.
- `rejects a token without health data consent`: 403.
- `gives the token subject as the user id`: a token with `sub: 'user-a'` returns `{ id: 'user-a' }`.
- `accepts a token signed after the issuer's key changes`: after `rotateKey()`, a newly signed token returns 200 without restarting the app.
- `serves health checks without a token`: `GET /health/live` returns 200.

- [ ] **Step 4: Run them to see them fail**

Run: `pnpm --filter app-api test:integration -- auth`
Expected: FAIL.

- [ ] **Step 5: Implement the auth module**

`TokenGuard` is a global guard built on `@nestjs/authentication`, set up the way the learning tests showed. It skips `@Public()` routes, checks consent after the token is verified, and maps `sub` to `AuthUser.id`.

- [ ] **Step 6: Run them to see them pass**

Run: `pnpm --filter app-api test:integration -- auth`
Expected: PASS.

- [ ] **Step 7: Commit** (with the user's go-ahead)

---

### Task 5: Keycloak realm and Mailpit

**Files:**
- Create: `infra/keycloak/trainer-realm.json`
- Modify: `docker-compose.yml`, `.env.example`, `docs/deployment.md`

**Interfaces:**
- Produces: realm `trainer` with registration and email verification on; public client `trainer-web` (standard flow, PKCE `S256`, redirect URIs and web origins `http://localhost:9080/*`); an audience mapper adding `trainer-api` to access tokens; a mapper putting the consent time in the access token as `health_data_consent_at`; SMTP read from `KEYCLOAK_SMTP_*`.

- [ ] **Step 1: Add `keycloak` and `mailpit` to Compose**

`keycloak` runs `start-dev --import-realm`, with the realm file mounted in `/opt/keycloak/data/import/`, `KC_HOSTNAME=http://localhost:8080`, and port 8080. `mailpit` exposes SMTP on 1025, and the UI and API on 8025.

- [ ] **Step 2: Configure the realm in the admin console, then export it**

Consent: if the running Keycloak version has a terms-and-conditions step on the registration form itself, use it, because it records the time of acceptance. Otherwise, add a required user-profile attribute shown on registration. Either way, the access token carries the time as `health_data_consent_at`. In the export, replace the SMTP values with environment placeholders in the form the realm import supports, and check they resolve in Step 4.

- [ ] **Step 3: Add the variables**

`KEYCLOAK_SMTP_HOST=mailpit`, `KEYCLOAK_SMTP_PORT=1025`, `KEYCLOAK_SMTP_FROM=no-reply@trainer.local`, `KEYCLOAK_SMTP_USER` and `KEYCLOAK_SMTP_PASSWORD` empty, and `KEYCLOAK_ADMIN_PASSWORD` under "Local only". Add the `KEYCLOAK_SMTP_*` rows to [deployment](../deployment.md).

- [ ] **Step 4: Verify from a clean start**

Run: `docker compose down -v && docker compose up -d keycloak mailpit`, open `http://localhost:8080/realms/trainer/account`, and register a user.
Expected: the form shows the consent field, and a verification email appears at `http://localhost:8025`. Task 6 automates this.

- [ ] **Step 5: Commit** (with the user's go-ahead)

---

### Task 6: `web`, the gateway, and the account journey

**Files:**
- Create: `apps/web/` (Vite React TypeScript), `apps/web/Dockerfile`, `apps/web/nginx.conf`, `apps/web/docker/40-write-config.sh`
- Create: `apps/web/src/app/runtime-config.ts`, `runtime-config.spec.ts`, `apps/web/src/app/App.tsx`, `apps/web/src/main.tsx`
- Create: `infra/apisix/config.yaml`, `infra/apisix/apisix.yaml`
- Create: `apps/web/playwright.config.ts`, `apps/web/e2e/account.spec.ts`
- Modify: `docker-compose.yml`, `.env.example`, `README.md`

**Interfaces:**
- Consumes: realm and client from Task 5.
- Produces: `type RuntimeConfig = { oidcIssuerUrl: string; oidcClientId: string }` and `fetchRuntimeConfig(): Promise<RuntimeConfig>`, which reads `/config.json` and rejects with an error naming the bad field.
- Produces: `App` with two states. Signed out shows "Sign in", which opens Keycloak, where its own Register link starts sign-up. Signed in shows the user's name and "Sign out". Later plans replace the signed-in state with real screens.

- [ ] **Step 1: Write the failing runtime-config tests**

- `reads the issuer and client id from config.json`: a stubbed `fetch` returns both fields, and the result matches.
- `names a missing client id`: the stub returns no `oidcClientId`, and it rejects with a message containing `oidcClientId`.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter web test`
Expected: FAIL.

- [ ] **Step 3: Implement `fetchRuntimeConfig` with Zod, and `main.tsx`**

`main.tsx` awaits the config, then renders `App` inside react-oidc-context's `AuthProvider`, with `redirect_uri` set to `window.location.origin` and an `onSigninCallback` that removes the code from the URL. If the config fails, it renders a plain error message.

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter web test`
Expected: PASS.

- [ ] **Step 5: Write the container start-up script**

`40-write-config.sh` is POSIX `sh`, run by the nginx image from `/docker-entrypoint.d/`. It exits non-zero if `OIDC_ISSUER_URL` or `OIDC_CLIENT_ID` is empty, and writes `/usr/share/nginx/html/config.json`. `nginx.conf` serves `index.html` for unknown paths, and sends `config.json` with `Cache-Control: no-store`.

- [ ] **Step 6: Add APISIX and `web` to Compose**

APISIX runs in standalone mode: `config.yaml` sets the YAML config provider, and `apisix.yaml` holds the routes. `/api/*` goes to `app-api:8000` with the path unchanged, and `/*` goes to `web:80`. Host port 9080. Add `OIDC_CLIENT_ID=trainer-web` to `.env.example`.

Verify: `curl -i http://localhost:9080/api/anything` returns 401 from `app-api`, and `curl http://localhost:9080/config.json` returns both fields.

- [ ] **Step 7: Write the end-to-end tests in `e2e/account.spec.ts`**

They run against the full Compose stack at `http://localhost:9080`. Each test uses a new email address.

- `signs up with consent and lands in the app`: register, tick consent, open the verification link from Mailpit's API (`GET http://localhost:8025/api/v1/messages`), and expect the signed-in state.
- `refuses sign-up without consent`: submit without ticking; expect an error on the form; the Keycloak admin API then returns no user with that email.
- `signs out`: after signing in, "Sign out" returns to the signed-out state, and opening the app again needs a fresh sign-in.
- `sends a password reset email`: request a reset from the Keycloak sign-in page, and expect a message for that address in Mailpit.

- [ ] **Step 8: Run them**

Run: `docker compose up -d --build && pnpm --filter web exec playwright test`
Expected: 4 passed.

- [ ] **Step 9: Add "Getting started" to `README.md`**

Steps: install Docker, and Node.js LTS with pnpm; `cp .env.example .env`; `docker compose up -d --build`; open `http://localhost:9080`; sign-up emails appear at `http://localhost:8025`. This replaces the "Setup steps will be added" line.

- [ ] **Step 10: Commit** (with the user's go-ahead)
