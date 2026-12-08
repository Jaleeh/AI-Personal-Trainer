# Phase 1 spec: meal logging MVP

Date: 2026-12-07

Phase 1 proves the core idea: a signed-in member types a meal in plain English, sees correct nutrition, and sees how the day compares to their targets. The scope comes from the [roadmap](../plans/2026-11-29-roadmap.md#phase-1-mvp-meal-logging). Requirement IDs refer to [project requirements](../project-requirements.md).

## Why

- It is the smallest slice that uses every part of the design: sign-in, user separation, both services, the food data pipeline and one model call.
- It is the first AI topic in the learning order: structured output. One model call turns text into food names and amounts, and code does the rest.
- The foundations (row-level security, sign-in, environment-only settings) are built here so later phases don't rework every table and endpoint.

## Goals

- A member can sign up with consent, sign in, sign out and reset their password (FR-53, FR-54).
- A member enters the profile fields that targets need, and gets calorie, macro and micronutrient targets (FR-1, FR-2, FR-3, FR-4, FR-27).
- A member logs a meal by typing it or by searching, corrects it, and saves it, for today or any past day (FR-6 to FR-10, FR-29, FR-30, FR-32, FR-33, FR-34, FR-52).
- The Today screen shows the day's intake against targets and the day's meals (FR-5, nutrition only).
- A member logs their bodyweight (FR-17).
- The whole stack runs locally with one Docker Compose command, free.

## Non-goals

These belong to later phases and are not built here.

- Evals, Langfuse and AI tracing, prompt-injection guards, disclaimer and pregnancy rules (Phase 2).
- Rate limits, token caps, scaling work, performance targets, accessibility audit (Phase 2).
- Data export and account deletion (Phase 2).
- CI pipeline (Phase 2).
- Chat assistant, reference documents, S3 (Phase 3).
- Meal labels (FR-31), goal-weight date (FR-28), bodyweight chart (FR-18, Phase 4).
- Training fields in the profile, and the planned workout on the Today screen.
- The OpenTelemetry, Prometheus, Grafana, Tempo and Loki stack, AWS Emulator and Terraform. Nothing in Phase 1 uses them, so whether Terraform creates the local S3 and SQS resources is settled in Phase 3, when S3 is first needed.

## Anti-goals

Phase 1 fails, even if every screen works, if any of these are true.

- A nutrition value or target shown to the user came from the model (NFR-1).
- A query can return another user's rows when the application filter is missing (NFR-15).
- Logging a meal is impossible when `ai-service` or the model is down.
- A setting differs between environments in code rather than in an environment variable (NFR-14).
- The app guesses a food or a weight instead of saying it can't match it or asking (FR-10, FR-29).

## Constraints

Everything in [tech stack](../tech-stack.md), [project structure](../project-structure.md), [deployment](../deployment.md) and the ADRs applies. In particular:

- `app-api` owns all app data and food search. `ai-service` only parses meal text and has no database in Phase 1. It reads only the settings it uses: `DATABASE_URL` from Phase 3, and `OTEL_EXPORTER_OTLP_ENDPOINT` from Phase 2. Its readiness check passes when the model endpoint can be reached.
- Food search goes through OpenSearch, fed by Debezium and Kafka from Postgres. Nothing writes to OpenSearch directly.
- UK products only (`FOOD_COUNTRIES=gb`).
- The UI follows [UI style](../design/ui-style.md) and the [Today mock-up](../design/today-screen.html).
- TypeScript tests use Vitest. Python tests use pytest.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| Full search pipeline in Phase 1: OpenSearch, Debezium and Kafka | Matches the architecture and avoids building search twice. More infrastructure before the first meal is logged | Chosen |
| Postgres text search in Phase 1, OpenSearch pipeline in Phase 2 | Reaches the meal parser sooner. Search is built twice, and the architecture needs a Phase 1 exception | Rejected |

## Local stack

Docker Compose starts these for Phase 1:

| Service | Purpose |
|---|---|
| `web` | React app, served with `/config.json` written at start-up |
| `apisix` | Gateway. Routes `/api/*` to `app-api` and everything else to `web`. The `/ai/*` route is added in Phase 3, when the browser first needs it |
| `app-api` | NestJS service |
| `ai-service` | FastAPI service, meal parser only |
| `postgres` | `wal_level=logical`, so Debezium can read changes |
| `pgbouncer` | Transaction mode |
| `keycloak` | Dev realm `trainer`, imported at start-up from `infra/keycloak/` |
| `mailpit` | Catches Keycloak's emails locally, so password reset works with no mail account |
| `kafka` | KRaft mode |
| `kafka-connect` | Debezium Postgres source connector and an OpenSearch sink connector |
| `opensearch` | Food index |

Ollama runs on the host. Langfuse arrives in Phase 2 with AI tracing. Until then, `ai-service` writes each meal parse's token use and user ID to its log, so token use is recorded per user (NFR-4) while the local model costs nothing. `apps/app-api` also provides a one-off `migrate` command and the `import-foods` command.

## Database roles

ADR-009 requires that the table owner can't bypass row-level security. Phase 1 uses three roles:

| Role | Used by | Rights |
|---|---|---|
| `app_owner` | The migration job, through `DATABASE_DIRECT_URL` | Owns every table. Row-level security is forced on owned tables, so even this role sees no user rows without the current user set |
| `app_api` | `app-api` at runtime and the food import, through `DATABASE_URL` | Not an owner and no `BYPASSRLS`. Read and write grants on app tables. Write on the shared food table is needed by the import only; no endpoint writes to it |
| `debezium` | Kafka Connect | `REPLICATION` and `SELECT` on the published tables only. No `BYPASSRLS`. `custom_food` has one extra policy that lets this role, and only this role, read every row, so the first snapshot sees custom foods. Debezium reads; it never writes |

The Debezium publication covers only the tables search needs: `food` and `custom_food`. Other user data never enters Kafka.

In [deployment](../deployment.md), `DATABASE_DIRECT_URL` uses the `app_owner` user, and the `debezium` connection settings are listed with the other variables.

## Sign-up and consent (FR-53, FR-54)

- Keycloak serves sign-up, sign-in, sign-out and password reset. Registration is on, email verification is on, and emails go to Mailpit locally and to SMTP settings from environment variables elsewhere.
- The registration form has a required "I agree to the app processing my health data" field, declared in Keycloak's user profile. The form can't be submitted without it, so no account is created without consent. The attribute stores the time of consent.
- The consent attribute is added to the access token as a claim. `app-api` refuses any request whose token lacks it, with `403`.
- The web app signs in with oidc-client-ts (authorisation code with PKCE). Signing out ends the Keycloak session.
- A user's ID everywhere is the token's `sub`.

## Profile (FR-1, Phase 1 fields)

| Field | Values | Stored as |
|---|---|---|
| Date of birth | Age 18 or over | Date. Age is worked out on the day, so it is never stale |
| Sex for energy calculations | Male, female | Enum. The form explains it picks the BMR equation |
| Height | cm, or ft and in | cm |
| Weight | kg, or st and lb | Not stored on the profile. It is the latest bodyweight entry. Saving a weight on the profile form saves a bodyweight entry for today |
| Activity level | One level per PAL value in SACN's report (below), described in everyday words | Enum |
| Goal | Cut, maintain, bulk | Enum |
| Pace | Slow, moderate, fast. Hidden when the goal is maintain | Enum |
| Country | Countries in `FOOD_COUNTRIES` only | ISO code |
| Time zone | IANA name, defaulted from the browser | Text |
| Units | Metric, imperial | Enum |

- Values are stored in metric. The web app converts for display and input.
- After first sign-in, a member with no profile goes straight to the profile form. Every other screen needs a profile.
- Editing the profile recalculates targets (FR-3).

## Targets (FR-2, FR-3, FR-4, FR-27)

All target maths lives in `targets.rules.ts` as pure functions.

### Calories

1. BMR uses the Henry (2005) equations for the member's sex and age band, from weight and height, as tabulated in SACN's *Dietary Reference Values for Energy* (2011).
2. Maintenance calories are BMR times the physical activity level (PAL) for the activity level. The PAL values, and so the number of activity levels, come from the "Identifying PAL values" section of the same SACN report. No other values are added.
3. Cut and bulk change maintenance by the pace, as a share of bodyweight per week, at 7,700 kcal per kg:

| Pace | Cut | Bulk |
|---|---|---|
| Slow | -0.25% | +0.10% |
| Moderate | -0.50% | +0.25% |
| Fast | -0.75% | +0.50% |

4. The calorie target is never below BMR. A computed target below BMR is raised to BMR.

The Henry coefficients and PAL values are copied from the SACN report, and unit tests check them against worked examples.

### Macros

- Protein: 2.0 g per kg of bodyweight on cut, 1.6 g per kg on maintain and bulk.
- Fat: 25% of the calorie target.
- Carbs: the calories left, at 4 kcal per g.
- If protein and fat leave no room for carbs, carbs are 0 and the target screen says so.

### Micronutrients

UK adult reference values. Sodium is a daily maximum. The rest are amounts to reach.

| Nutrient | Target |
|---|---|
| Fibre | 30 g |
| Sodium | at most 2.4 g |
| Iron | 8.7 mg; 14.8 mg for women aged 18 to 50 |
| Calcium | 700 mg |
| Vitamin D | 10 µg |

Many Open Food Facts products leave out iron, calcium and vitamin D. When any food in a day has no value for a nutrient, that nutrient's total is shown as "at least" the sum.

### Overrides

- The member can override calories, protein, carbs or fat. The other values follow the same rules as above, starting from the overridden ones:

| Overridden | What follows |
|---|---|
| Calories | Fat (25%) and carbs (the calories left) are worked out from the overridden calories |
| Protein or fat | Carbs are worked out again as the calories left |
| Carbs | Nothing. If the macros then add up to more than the calorie target, it is allowed, and the target screen shows a warning |

- A calorie override below BMR is refused, with a message showing the floor.
- Overrides survive profile changes. Each can be reset to the computed value.

### History

Targets are saved as a new version with an effective date whenever the profile, the latest bodyweight entry or an override changes. The effective date is always today. A day is compared with the targets in effect on that day, so changing the profile doesn't change how past days look.

## Food data and search

### Import

`import-foods full` and `import-foods daily` follow [deployment](../deployment.md#food-data-import). In addition:

- Only products with energy in kcal, protein, carbs and fat per 100 g (or 100 ml) are imported. Products missing any of these can't be shown correctly, so they are skipped.
- Each product keeps: Open Food Facts code, name, brand, countries, serving size in g or ml when given, and per-100 values for energy, protein, carbs, fat, fibre, sodium, iron, calcium and vitamin D.
- A product deleted upstream is deleted from `food`. Past meals are unaffected, because they keep their own copy.

### Custom foods (FR-30)

- A member creates a custom food by entering values per 100 g, or by building it from ingredients: foods and their weights. Ingredient values are summed and scaled to per 100 g.
- Custom foods have an optional serving size, and the member can edit and delete them. Editing a custom food doesn't change meals already logged.
- `custom_food` has a `user_id` and a row-level security policy.

### Search

- Debezium streams `food` and `custom_food` into OpenSearch. One query searches both. Custom foods are always filtered to the current user's `user_id`.
- Results favour the member's own custom foods, then products sold in their country, then text relevance.
- Food search terms never leave the service (NFR-3).
- A food a member just created shows up in search within a few seconds, not instantly. The UI says "Saved" and doesn't search for it straight away.

## Logging a meal

Both paths end at the same review screen. Every number on it comes from `app-api`.

### Review screen (FR-7, FR-8)

- Shows each item: food name, amount in g or ml, and its calories and macros, plus the meal total.
- Each item can change food (pick from that item's other search results, or search again), change amount, or be removed. Items can be added by search.
- An item flagged "needs a weight" (FR-29) shows no nutrition until a weight is entered.
- An item with no match (FR-10) says "Couldn't find this food" and offers search, enter by hand, or build from ingredients (FR-30). It is never filled in with a guess.
- The meal can't be saved while an item needs a weight or has no food.
- Every change calls `POST /api/v1/meals/preview`, which returns the nutrition. The web app never calculates it.

### Plain English (FR-6)

1. The web app sends the text and the day to `POST /api/v1/meals/parse`.
2. `app-api` calls `ai-service`'s meal parser, forwarding the member's token, with the `AI_PARSE_TIMEOUT_SECONDS` timeout.
3. The parser makes one model call with structured output and returns a list of items: food name, quantity and unit. It returns no nutrition. Output that fails the schema is an error.
4. For each item, `app-api` searches for the name and takes the top result above a relevance cut-off. Below it, the item has no match.
5. `app-api` turns the amount into grams (rules below) and returns the draft for the review screen.

If `ai-service` errors, times out or returns invalid output, `app-api` replies with a clear error code. The web app says "Couldn't read that meal. You can add the foods by search instead." and opens search, with the text kept on screen (NFR-6, pulled forward because search and pick exists in this phase).

### Amounts

| Unit from the parser | Grams |
|---|---|
| g, kg, oz, lb | Converted by weight |
| ml, l | Converted by volume, using the per-100 ml values |
| Piece, slice, serving | Quantity times the food's serving size, if it has one. Otherwise "needs a weight" |
| No unit with a count ("2 eggs") | Treated as pieces |
| Anything else (bowl, cup, handful, "some") | "Needs a weight" |

### Search and pick (FR-52)

The member searches, picks a result, sets the amount, and repeats. It never calls `ai-service`.

### Saving, editing and deleting (FR-9, FR-33, FR-34)

- A meal belongs to a day: a calendar date in the member's time zone. A day runs midnight to midnight in that time zone (FR-34).
- "Today" is worked out in `app-api` from the member's time zone. Logging for a past day sends that date. Future dates are refused.
- Saving sends each item's food reference and grams. `app-api` looks up the food and stores a copy of the name and nutrition with the item, so later changes to food data never change past logs.
- Editing a meal keeps the stored copy for unchanged items, and looks up the food again for changed or new ones.
- Deleting a meal asks for confirmation in the UI.
- `meal` and `meal_item` have a `user_id` and row-level security policies.

### Recent meals (FR-32)

- Lists the member's last 10 distinct meals, newest first.
- Choosing one opens the review screen with its items for the chosen day, priced from current food data. An item whose food no longer exists shows as "Couldn't find this food".

## Today screen (FR-5)

Follows the [Today mock-up](../design/today-screen.html), without the "Next session" card.

- Shows the chosen day, today by default. The member can move to past days and log for them.
- Headline: calories left of the target, inside the calorie arc split into protein, carbs and fat.
- Each macro row shows a status in words. Status compares how far the member is through that macro's target with how far they are through the calorie target:

| Gap (macro share minus calorie share) | Status |
|---|---|
| Within 10 points either way | On track |
| 10 to 25 points under | A little low |
| More than 25 points under | Low |
| 10 to 25 points over | A little high |
| More than 25 points over | High |

- Before anything is logged, every row says "Nothing logged yet".
- "Details" shows grams for each macro and the five micronutrients against their targets. Sodium only shows "High" when over the maximum.
- Below the card: the day's meals with their calories, each opening the review screen to edit or delete.
- "Log a meal" opens a text box with "Search instead" and "Recent meals" beside it.
- Status rules live in `app-api`, returned by `GET /api/v1/days/{date}`.

## Bodyweight (FR-17)

- The member logs a weight for a day, today by default. One entry per day; logging again replaces it.
- Entries can be edited and deleted.
- The latest entry by date is the member's weight. When the latest entry changes, targets are recalculated as a new version effective today, never back-dated, so past days keep their targets.
- `bodyweight_entry` has a `user_id` and a row-level security policy.
- Shown on the Progress screen as the latest entry and a list, as in the Screens table in [project requirements](../project-requirements.md#10-screens). The chart is Phase 4 (FR-18).

## API

`app-api`, all under `/api`, all needing a valid token with consent. Request and response shapes come from the DTOs and land in the committed `openapi.json`.

| Endpoint | Purpose |
|---|---|
| `GET`, `PUT /profile` | Read and save the profile |
| `GET /targets?date=` | Targets in effect on a day, with which values are overridden |
| `PUT /targets/overrides`, `DELETE /targets/overrides/{field}` | Set or reset an override |
| `GET /foods/search?q=` | Search foods and the member's custom foods |
| `GET`, `POST /custom-foods`, `PUT`, `DELETE /custom-foods/{id}` | Custom foods |
| `POST /meals/parse` | Plain-English text to a draft |
| `POST /meals/preview` | Items to nutrition, for the review screen |
| `GET /meals?date=`, `POST /meals`, `PUT`, `DELETE /meals/{id}` | Meals |
| `GET /meals/recent` | Recent meals |
| `GET /days/{date}` | Today screen data: targets, totals, statuses, meals |
| `GET`, `PUT`, `DELETE /bodyweight/{date}`, `GET /bodyweight` | Bodyweight |

`ai-service` exposes `POST /meal-parser/parse` and health checks. It checks the forwarded token with PyJWT's JWKS client, against the same issuer and audience as `app-api`.

## Settings

New environment variables, added to `.env.example` and [deployment](../deployment.md) in the change that reads them:

| Variable | Service | Purpose |
|---|---|---|
| `DEBEZIUM_DATABASE_USER`, `DEBEZIUM_DATABASE_PASSWORD` (secret) | `kafka-connect` | Debezium's Postgres login |
| `KEYCLOAK_SMTP_HOST`, `KEYCLOAK_SMTP_PORT`, `KEYCLOAK_SMTP_FROM`, `KEYCLOAK_SMTP_USER`, `KEYCLOAK_SMTP_PASSWORD` (secret) | `keycloak` | Where sign-up and reset emails go. Mailpit locally |
| `FOOD_MATCH_MIN_SCORE` | `app-api` | Relevance cut-off for matching parsed foods |

`LLM_MODEL` gets its local value in this phase.

## Testing

- **Unit (Vitest, pytest):** the rules files. Targets against SACN worked examples, the BMR floor, amounts to grams, nutrition sums, statuses, meal day from a time zone. The parser's output checks against a fixed set of model responses.
- **Integration (`app-api`):** real Postgres through PgBouncer. Row-level security: user B can't read, change or delete user A's meals, custom foods, bodyweight, profile or targets, including through a query with no user filter. The parse fallback with `ai-service` stubbed to fail and time out.
- **Learning tests, first:** `@nestjs/authentication` with a Keycloak token through JWKS; Prisma's row-level security syntax; Prisma through PgBouncer in transaction mode; the Debezium to OpenSearch path for one row.
- **Local checks:** the lint rule that keeps `rules` files pure and the `openapi.json` drift check run as `pnpm` and `uv` scripts in Phase 1. CI runs the same scripts from Phase 2.
- **Components:** Storybook stories for the review screen and Today card in each state, with the accessibility add-on.
- **End to end (Playwright, local stack with Ollama):** sign up with consent, fill in the profile, log "2 eggs and toast", fix an amount, save, and see the Today screen update. A second run logs by search with `ai-service` stopped.
- **Parser check set:** 20 meal texts with expected items, run by hand against the local model. The local model is the one that does best on this set within the 10-second limit. This set seeds the Phase 2 eval suite.

## Build order

Each step ends with something that runs.

1. Skeleton: Compose with Postgres, PgBouncer, Keycloak, APISIX, Mailpit, `app-api` and `web`. Health checks, sign-in, consent check, roles and migrations. Learning tests.
2. Profile and targets.
3. Food import, Kafka, Debezium, OpenSearch and search.
4. Search and pick, review screen, meals, past days, custom foods.
5. Today screen.
6. `ai-service`, meal parser, plain-English path and fallback.
7. Recent meals and bodyweight.
8. End-to-end tests, and the local machine's minimum specs in [deployment](../deployment.md#local-machine).

## Done when

- Every goal above works end to end on the local stack, from a fresh clone and one Compose command plus `import-foods full`.
- The row-level security tests pass for every user-owned table.
- Stopping `ai-service` leaves meal logging working by search.
- Every number on screen traces back to `app-api` rules and food data.
- [Deployment](../deployment.md), [tech stack](../tech-stack.md) and [project structure](../project-structure.md) match what was built.

## Left to the builder

- Prisma schema details, index names, and OpenSearch mappings and analyzers.
- The OpenSearch sink connector, from those that meet the open-source rule.
- The prompt, and the exact parser output schema within the shape above.
- `FOOD_MATCH_MIN_SCORE`'s local value, tuned on the parser check set.
- Wording of the activity levels and form help text.
- Screen layout beyond the Today mock-up, within [UI style](../design/ui-style.md).
