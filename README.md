# Personal Trainer App

An AI personal trainer on the web. It plans your meals and gym sessions, tracks your progress, and has a built-in assistant you can chat with. Anyone can sign up, and it works in a phone or desktop browser.

It is built as a production service designed for millions of users, and is deployed to AWS, with the services on Kubernetes. Locally, the whole stack runs free with Docker Compose.

> **Not medical advice.** The app gives general nutrition and training guidance. Speak to a GP or pharmacist about medication, health conditions or symptoms.

## What it does

| Area | What you can do |
|---|---|
| Account | Sign up, sign in and manage your account. Your data is yours alone. |
| Profile and targets | Enter your details and goal (cut, maintain or bulk). The app works out daily calorie, macro and key micronutrient targets. |
| Meal logging | Type a meal in plain English, such as "2 eggs and toast". The app finds the foods, shows the nutrition, and lets you fix anything before saving. |
| Meal plan | Get a 7-day meal plan that hits your targets and fits your diet, plus a shopping list. |
| Training | Get a weekly program based on your goal, experience, equipment and schedule. Log sets, reps and weights. |
| Progress | Track bodyweight and strength over time, and get a weekly check-in with suggested changes. |
| Trainer assistant | Ask questions about your own data, or ask it to log a meal or change your program. It always asks before changing saved data. |
| Your data | Export everything, or delete your account and all your data. |

The full list is in [project requirements](docs/project-requirements.md).

## Principles

- **Your data stays apart.** Every user's data is separated in the application and enforced by the database.
- **Accurate.** Nutrition values and targets are calculated from the food database and formulas, never made up by the AI.
- **Safe.** Calorie targets never go below your BMR, and the assistant declines medical questions.
- **Still works without AI.** If the model is down or gives bad output, you can enter data by hand.
- **Any model.** The AI runs on a self-hosted model (Ollama locally, vLLM in production), and can switch to Claude or OpenAI with configuration alone.
- **Open source.** Every tool is open source and used in production by enterprises.
- **Same build everywhere.** Development and production run the same images. Only environment variables change.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, TanStack Query, Tailwind CSS, React Aria |
| Backend | Two services: `app-api` (TypeScript, NestJS, Prisma) and `ai-service` (Python, FastAPI, SQLAlchemy, Alembic) |
| Sign-in | Keycloak (OpenID Connect) |
| API gateway | Apache APISIX |
| Database | PostgreSQL with row-level security, plus Open Food Facts data |
| Search | OpenSearch, kept up to date by Debezium and Kafka |
| AI | LangChain / LangGraph. Ollama locally, vLLM in production, or Anthropic or OpenAI |
| Tracing and evals | Langfuse (self-hosted) |
| Observability | OpenTelemetry, Prometheus, Grafana, Tempo, Loki |
| Local environment | Docker Compose, with AWS Emulator for S3 and SQS |
| Infrastructure as code | Terraform |
| Production | Kubernetes on AWS for the services (set up in a separate project), S3 and CloudFront for the frontend |

See [tech stack](docs/tech-stack.md) for the reasons behind each choice.

## Roadmap

| Phase | Theme |
|---|---|
| 1 | MVP: meal logging |
| 2 | Production ready |
| 3 | Trainer assistant |
| 4 | Training |
| 5 | Meal plan |
| 6 | Progress and check-ins |
| 7 | Extras |

Details are in the [roadmap](docs/plans/2026-11-29-roadmap.md).

## Documentation

| Document | What it covers |
|---|---|
| [Project requirements](docs/project-requirements.md) | What the app must do, and how well |
| [Architecture](docs/architecture.html) | How a request moves through the app |
| [Tech stack](docs/tech-stack.md) | Tools and why they were chosen |
| [UI style](docs/design/ui-style.md) | How the app looks: layout, colours, type and accessibility |
| [Project structure](docs/project-structure.md) | How the repository is laid out, and where code goes |
| [Deployment](docs/deployment.md) | Environments and every environment variable |
| [Reference documents](docs/reference-documents.md) | Sources the assistant answers from |
| [Roadmap](docs/plans/2026-11-29-roadmap.md) | Delivery phases |
| [ADRs](docs/adrs/README.md) | Architecture decisions |
| [`docs/plans/`](docs/plans/) and [`docs/specs/`](docs/specs/) | Plans and specs for each phase |

## Getting started

You need [Docker](https://docs.docker.com/get-docker/) with Docker Engine 26 or later and Docker Compose 2.27 or later, because the stack mounts part of a volume with `subpath`. Ports 5432, 8025, 8080 and 9080 must be free ([local ports](docs/deployment.md#local-ports)).

1. Copy the settings file: `cp .env.example .env`
2. Start the stack: `docker compose up -d --build`
3. Open the app at `http://localhost:9080`.
4. Sign-up and password reset emails arrive in Mailpit at `http://localhost:8025`.

### Running the tests

The tests need [Node.js](https://nodejs.org/) 24 and [pnpm](https://pnpm.io/installation) 10.

1. Install dependencies: `pnpm install`
2. Install the browser for the end-to-end tests once: `pnpm --filter web exec playwright install chromium`
3. Run a script from the repository root:

| Script | Runs | Needs |
|---|---|---|
| `pnpm test:unit` | Unit tests for both apps | Nothing else |
| `pnpm test:integration` | `app-api` integration tests. They start their own Postgres and PgBouncer containers | Docker running |
| `pnpm test:e2e` | End-to-end tests in a browser | The stack running ([Getting started](#getting-started)) |
| `pnpm test:api` | Every `app-api` test: unit, then integration | Docker running |
| `pnpm test:web` | Every `web` test: unit, then end-to-end | The stack running |
| `pnpm test:all` | Every test: unit, integration, then end-to-end | The stack running |
