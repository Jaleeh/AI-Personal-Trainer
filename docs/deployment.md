# Deployment

Date: 2026-12-06

How the app runs locally and in production, and every setting that differs between them. The reasons are in [ADR-005](adrs/adr-005-how-settings-differ-between-environments.md).

## Environments

| | Local | Production |
|---|---|---|
| Runs on | Docker Compose on a laptop | Kubernetes on AWS, set up in a separate project |
| Images | The same images | The same images |
| Frontend | nginx container serving the build, behind APISIX | The same build in S3, served through CloudFront ([below](#frontend-in-production)) |
| Settings | `.env` file, copied from `.env.example` | Kubernetes ConfigMaps and Secrets |
| Model | Ollama on the host | vLLM on GPU nodes, or a cloud provider ([ADR-006](adrs/adr-006-how-self-hosted-models-are-served-in-production.md)) |
| Database | Postgres and PgBouncer containers | Amazon RDS for PostgreSQL, with PgBouncer in the cluster |
| Search | OpenSearch container | Amazon OpenSearch Service |
| Kafka | Kafka and Kafka Connect containers | Amazon MSK and MSK Connect |
| AWS services | AWS Emulator ([ADR-007](adrs/adr-007-how-aws-services-are-emulated-locally.md)) | AWS |
| Sign-in | Keycloak container with a dev realm | Keycloak, or a managed OpenID Connect provider |

## Rules

- Each service builds one image, which runs unchanged everywhere. The frontend is built once, and the same files go to every environment. Nothing is baked in per environment.
- Every setting that differs is an environment variable. Code never checks which environment it is in.
- Services validate every setting at start-up and refuse to start if one is missing or invalid.
- Secrets are never committed or baked into an image. Locally they live in `.env`, which is git-ignored. In production they come from Kubernetes Secrets.
- `.env.example` is committed and lists every variable with a safe local value. A new variable is added there in the same change that reads it.

## Environment variables

Variables marked (secret) hold credentials. They come from `.env` locally and from Kubernetes Secrets in production.

### Local database

Local only. Production roles and passwords come from the infrastructure project. The local init script `infra/postgres/init/01-create-roles.sh` reads these variables.

| Variable | Purpose | Local value |
|---|---|---|
| `POSTGRES_PASSWORD` (secret) | Password of the `postgres` superuser | `local-postgres-password` |
| `APP_OWNER_PASSWORD` (secret) | Password of the `app_owner` role, which owns the schema and runs migrations | `local-app-owner-password` |
| `APP_API_PASSWORD` (secret) | Password of the `app_api` role, which `app-api` uses at runtime | `local-app-api-password` |

### Keycloak

Keycloak reads the SMTP settings when it imports the realm, so a change takes effect on a fresh import. Locally, mail goes to Mailpit, whose inbox is at `http://localhost:8025`.

| Variable | Purpose | Local value |
|---|---|---|
| `KEYCLOAK_ADMIN_PASSWORD` (secret) | Local only. Password of the `admin` user in the `master` realm, created when Keycloak first starts | `local-keycloak-admin-password` |
| `KEYCLOAK_SMTP_HOST` | Mail server for verification and password reset emails | `mailpit` |
| `KEYCLOAK_SMTP_PORT` | Mail server port | `1025` |
| `KEYCLOAK_SMTP_FROM` | Sender address | `no-reply@trainer.local` |
| `KEYCLOAK_SMTP_USER` | Mail server user. Empty when `KEYCLOAK_SMTP_AUTH` is `false` | empty |
| `KEYCLOAK_SMTP_PASSWORD` (secret) | Mail server password. Empty when `KEYCLOAK_SMTP_AUTH` is `false` | empty |
| `KEYCLOAK_SMTP_AUTH` | `true` to sign in to the mail server with the user and password | `false` |
| `KEYCLOAK_SMTP_STARTTLS` | `true` to require STARTTLS. Mailpit doesn't offer it | `false` |

### Both services

| Variable | Purpose | Local value |
|---|---|---|
| `DATABASE_URL` (secret) | Postgres connection, through PgBouncer. Each service has its own database role | `postgresql://app_api:…@pgbouncer:6432/app`. `ai-service` uses the `postgresql+asyncpg://` scheme |
| `DATABASE_DIRECT_URL` (secret) | Direct Postgres connection, bypassing PgBouncer. Read only by the migration job, because migrations take a session-level lock that transaction pooling doesn't keep | `postgresql://app_owner:…@postgres:5432/app` |
| `OIDC_ISSUER_URL` | Issuer a token must come from. Matches the issuer the browser signs in with | `http://localhost:8080/realms/trainer` |
| `OIDC_JWKS_URL` | Where the services fetch the issuer's public keys. Locally its host differs from the issuer's, because containers can't reach the browser's `localhost` | `https://keycloak:8443/realms/trainer/protocol/openid-connect/certs` |
| `OIDC_AUDIENCE` | Audience a token must be issued for | `trainer-api` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | From Phase 2. Where traces and metrics are sent | `http://otel-collector:4317` |
| `LOG_LEVEL` | Log detail | `INFO` |

### `app-api`

| Variable | Purpose | Local value |
|---|---|---|
| `AI_SERVICE_URL` | Where to send meal text for parsing | `http://ai-service:8000` |
| `OPENSEARCH_URL` | Food search | `http://opensearch:9200` |
| `AI_PARSE_TIMEOUT_SECONDS` | How long to wait for the meal parser before falling back to search and pick (NFR-6) | `10` |
| `API_DOCS_ENABLED` | `true` to serve Swagger UI at `/api/docs` and the OpenAPI document at `/api/docs-json`. Both skip the token check, so production leaves it unset, which means `false` | `true` |
| `NODE_EXTRA_CA_CERTS` | Local only. Certificate authority file Node trusts in addition to its built-in list, so `app-api` can fetch keys from Keycloak over https. Unset in production, where the issuer has a public certificate | `/certs/ca.crt` |

### `ai-service`

| Variable | Purpose | Local value |
|---|---|---|
| `APP_API_URL` | Where assistant tools send their calls | `http://app-api:8000` |
| `LLM_PROVIDER` | `ollama`, `anthropic` or `openai` | `ollama` |
| `LLM_MODEL` | Model name for the chosen provider | Not chosen yet |
| `LLM_BASE_URL` | Model endpoint. Empty for cloud providers | `http://host.docker.internal:11434` |
| `LLM_API_KEY` (secret) | Cloud provider key. Empty for Ollama | empty |
| `AI_DAILY_TOKEN_LIMIT` | Model tokens one user may use per day (NFR-17) | Set in the Phase 2 plan |
| `LANGFUSE_HOST` | Langfuse address | `http://langfuse:3000` |
| `LANGFUSE_PUBLIC_KEY` | Langfuse project key | from the local Langfuse project |
| `LANGFUSE_SECRET_KEY` (secret) | Langfuse project secret | from the local Langfuse project |
| `EMBEDDING_PROVIDER` | From Phase 3. `ollama` or `openai` | `ollama` |
| `EMBEDDING_MODEL` | From Phase 3 | Not chosen yet |
| `EMBEDDING_BASE_URL` | From Phase 3 | `http://host.docker.internal:11434` |
| `EMBEDDING_API_KEY` (secret) | From Phase 3. Empty for Ollama | empty |
| `OPENSEARCH_URL` | From Phase 3. Reference document search | `http://opensearch:9200` |
| `AWS_ENDPOINT_URL` | From Phase 3. AWS endpoint. Unset in production so the SDK uses AWS | `https://aws-emulator:9297` |
| `AWS_CA_BUNDLE` | From Phase 3. Trusts the emulator's certificate. Unset in production | path to the emulator's CA certificate |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (secret) | From Phase 3. Local only. Unset in production, where the pod's IAM role supplies credentials | keys the emulator generates when it starts |
| `AWS_DISABLE_HOST_PREFIX_INJECTION` | From Phase 3. Needed by Boto3 to reach the emulator. Unset in production | `true` |
| `AWS_REGION` | From Phase 3 | `eu-west-2` |
| `REFERENCE_DOCS_BUCKET` | From Phase 3. Bucket the document import reads | `reference-docs` |
| `MEAL_PLAN_QUEUE_URL` | From Phase 5. Meal plan job queue | from Terraform output |

Anthropic has no embedding model, so `EMBEDDING_PROVIDER` offers Ollama and OpenAI only.

To use vLLM in production, set `LLM_PROVIDER=openai` and point `LLM_BASE_URL` at the vLLM service. vLLM speaks the OpenAI API, so no code changes. The same works for embeddings.

### Frontend

These become `/config.json`, which the browser reads before it loads the app. The issuer's origin is also the only other origin the Content Security Policy lets the browser connect to.

Locally, the frontend container writes `/config.json` and the Content Security Policy when it starts, and refuses to start if either variable is empty or the issuer isn't an http or https URL. In production, the deploy step writes them for each environment ([below](#frontend-in-production)).

| Variable | Purpose | Local value |
|---|---|---|
| `OIDC_ISSUER_URL` | Sign-in issuer the browser redirects to | `http://localhost:8080/realms/trainer` |
| `OIDC_CLIENT_ID` | Public client ID for the browser | `trainer-web` |

### Food data import

The import is a command in the `app-api` image ([project structure](project-structure.md#appsapp-api)). Both commands download what they need from Open Food Facts themselves. `import-foods full` loads every product for the configured countries, and runs once as a one-off job. `import-foods daily` downloads and applies the latest daily change file, and runs as a scheduled job with no one involved. Open Food Facts keeps only the last 13 days of change files, so if the scheduled job fails for longer, run `full` again. Locally, run `pnpm import-foods full` in the `app-api` container.

| Variable | Purpose | Local value |
|---|---|---|
| `FOOD_COUNTRIES` | Countries whose Open Food Facts products are imported. `gb` in every environment at launch | `gb` |

## Local sign-in realm

Keycloak imports the `trainer` realm from `infra/keycloak/trainer-realm.json` when it starts. Registration, email verification and password reset are on, and the email address is the username. With email verification on, the registration form has no password fields: the user sets a password after following the link in the verification email.

The realm is for local use only: brute-force protection is off, there is no password policy, and `sslRequired` is `external`. Production realm settings come from the infrastructure project.

- **Client.** `trainer-web` is a public client for the browser: authorisation code flow with PKCE (`S256`), redirect URIs `http://localhost:9080/*`, web origin `http://localhost:9080`. Direct access grants are off.
- **Client scope.** `trainer-api` is a default scope of `trainer-web`. It adds `trainer-api` to the access token's audience and adds the consent claim.
- **Consent.** The registration form has a required "I agree to the app processing my health data" checkbox. This is Keycloak's "Terms and conditions" step in the registration flow, with its wording set in the realm's localization texts. The form can't be submitted without it, so no account is created without consent.
- **Consent claim.** The access token claim `health_data_consent_at` holds the account's creation time (`createdTimestamp`, milliseconds since the epoch, as a string). This is the time of consent, because self-registration is the only way an account is created. An account created by an admin or through a federated identity provider would carry the claim too, so adding either of those needs a stored consent attribute first.

Keycloak serves http on port 8080 for the browser and https on port 8443 for the services' key fetches. A one-off Compose service, `certs`, creates a local certificate authority and a server certificate for `keycloak` and `localhost` in the `keycloak-certs` volume, unless they already exist, and then discards the authority's key. `app-api` mounts only the authority's certificate, which `NODE_EXTRA_CA_CERTS` points at. Tokens carry `iss` `http://localhost:8080/realms/trainer` whichever host they're fetched from, because `KC_HOSTNAME` fixes it.

Keycloak keeps no data volume, so after `docker compose down` and `up` it starts from a fresh realm import, with every account and signing key gone. Postgres keeps its data in the `postgres-data` volume, so rows for the old accounts stay behind. Use `docker compose down -v` to reset both together.

## Local ports

Compose publishes these ports on `127.0.0.1` only, so nothing else on the network can reach them. They must be free before the stack starts.

| Port | Service | Used for |
|---|---|---|
| 9080 | APISIX | The app. APISIX is the browser's only entry point |
| 8080 | Keycloak | Sign-in pages, the admin console, and the admin API the end-to-end tests call |
| 8025 | Mailpit | The inbox, and the API the end-to-end tests read emails from |
| 5432 | Postgres | `pnpm migrate` from a checkout ([below](#what-each-service-provides-for-kubernetes)) |

PgBouncer, `app-api` and Mailpit's SMTP port are reachable only inside the Compose network.

## Frontend in production

The frontend isn't a container in production. Its built files are served from S3 through CloudFront ([ADR-005](adrs/adr-005-how-settings-differ-between-environments.md)).

| Need | How it's met |
|---|---|
| One domain for the browser | CloudFront sends `/api/*` and `/ai/*` to the gateway, and everything else to S3. No CORS is needed, and `'self'` in the Content Security Policy covers API calls |
| Bucket access | The bucket is private. Only CloudFront can read it, through Origin Access Control |
| Fallback to `index.html` | A CloudFront Function serves `index.html` for paths that aren't files, so a refresh on an app route works |
| Caching | `config.json` is `no-store` and `index.html` is `no-cache`. Hashed JS and CSS files are cached |
| Security headers and Content Security Policy | A CloudFront response headers policy per environment, with the same headers as `apps/web/security-headers.conf`, the issuer's origin in the policy, and `Strict-Transport-Security`, because CloudFront is where HTTPS ends |
| HTTPS certificate | An ACM certificate in `us-east-1`, which CloudFront requires |

Each release:

1. CI builds `dist` once.
2. The deploy step uploads the same `dist` to each environment's bucket.
3. It writes that environment's `config.json` from `OIDC_ISSUER_URL` and `OIDC_CLIENT_ID`, and uploads it with `Cache-Control: no-store`.
4. It clears CloudFront's cached copy of `index.html` and `config.json`.
5. Playwright smoke tests run against the environment: the page loads, sign-in works, a refresh on an app route works, and the Content Security Policy header is present.

## What each service provides for Kubernetes

| Need | How it's met |
|---|---|
| Liveness | `GET /health/live` returns 200 while the process is running |
| Readiness | `GET /health/ready` returns 200 only when the database and other required dependencies can be reached |
| Graceful shutdown | Finishes in-flight requests and open streams on `SIGTERM` before exiting |
| Database migrations | Run as a separate one-off job before a deploy, never at service start-up. Many copies starting at once would otherwise race to migrate. The job connects with `DATABASE_DIRECT_URL`. Locally, the Compose `migrate` service runs it from the `app-api` image and `app-api` waits for it to finish, and from a checkout, `pnpm migrate` in `apps/app-api` runs it when `DATABASE_DIRECT_URL` is set to the published port, for example `postgresql://app_owner:…@localhost:5432/app`. Prisma doesn't read `.env`, and the Compose hostname `postgres` doesn't resolve on the host |
| Scaling | No state is held between requests, so copies can be added or removed at any time (NFR-13) |

## Local machine

The machine needs enough memory for OpenSearch, Kafka and Kafka Connect (all on the JVM), Keycloak, AWS Emulator, both services, and the local model at the same time. Minimum specs will be added once Phase 1 has been run end to end.

## Production model

Not chosen. See open question 1 in [project requirements](project-requirements.md#11-open-questions).
