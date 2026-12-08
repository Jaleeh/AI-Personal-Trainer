# Personal Trainer App: Project Requirements

Date: 2026-12-06
Version: 0.3

## 1. Purpose

The client wants an AI-powered personal trainer application. It plans a user's meals and gym sessions, tracks their progress, and gives guidance through a built-in assistant.

The app is a hosted web service for the public. It is designed for millions of users and deployed to AWS, with the services on Kubernetes ([ADR-001](adrs/adr-001-who-uses-the-app-and-where-it-runs.md)).

## 2. Business goals

- Help users hit daily calorie, macro and key micronutrient targets.
- Give users a structured, goal-based weekly training program.
- Make logging meals and workouts fast enough to do every day, including on a phone at the gym.
- Show clear progress over time to keep users motivated.
- Keep the cost of running the AI visible per user, and keep local development free.

## 3. Users

| User | Description |
|---|---|
| Member | A member of the public managing their own nutrition and training. They sign up themselves, use a phone or desktop browser, and are not a nutrition or fitness expert. Each member sees only their own data. |
| Operator | Someone on the team who runs the service. They manage accounts through the identity provider's admin console. The app has no admin screens. |

## 4. Functional requirements

Priority: **M** = Must have, **S** = Should have, **C** = Could have.

Requirement IDs are never reused, so gaps in the numbering are expected.

### 4.1 Account

| ID | Requirement | Priority |
|---|---|---|
| FR-53 | A member can sign up, sign in, sign out and reset their password. | M |
| FR-54 | At sign-up, a member gives explicit consent for the app to process their health data. Without it, no account is created. | M |

### 4.2 Profile and targets

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | The user can enter and update their profile: age, sex, height, weight, activity level, goal (cut / maintain / bulk), pace (slow / moderate / fast), goal weight, dietary preferences and restrictions, available equipment, training days per week, maximum session length, training experience (beginner / intermediate / advanced), injured body areas, pregnancy or breastfeeding, country, time zone, and units (metric / imperial). | M |
| FR-2 | The system calculates daily calorie and macro targets from the profile. BMR uses the Henry equations, as in the UK's SACN energy guidance. | M |
| FR-3 | The system recalculates targets whenever the profile changes. | M |
| FR-4 | The system sets daily targets for key micronutrients: fibre, sodium, iron, calcium and vitamin D. | S |
| FR-27 | The user can override any calorie or macro target by hand. The calorie floor (NFR-2) still applies. | S |
| FR-28 | The system shows an estimated date for reaching the goal weight, based on the chosen pace. | S |

### 4.3 Today dashboard

| ID | Requirement | Priority |
|---|---|---|
| FR-5 | The dashboard shows today's intake against targets, today's meals and today's planned workout. | M |

### 4.4 Meal logging

| ID | Requirement | Priority |
|---|---|---|
| FR-6 | The user can log a meal by typing it in plain English (e.g. "2 eggs and toast"). | M |
| FR-7 | The system identifies the foods and portions and shows their nutrition before saving. | M |
| FR-8 | The user can correct foods and portions before saving. | M |
| FR-9 | The user can edit and delete logged meals. | M |
| FR-10 | Nutrition values come from a recognised food database (Open Food Facts), favouring products sold in the user's country. If a food can't be matched, the system says so and doesn't guess. | M |
| FR-29 | If an amount is vague (e.g. "a bowl of rice"), the system asks for the weight before showing nutrition. | M |
| FR-30 | For a food that can't be matched, the user can build it from ingredients or enter its nutrition by hand. It is saved as a custom food for reuse. | M |
| FR-31 | The user can give each meal a label, using labels they create themselves (e.g. "pre-workout"). | S |
| FR-32 | The user can log a recent meal again from a list of recent meals. | S |
| FR-33 | The user can log, edit and delete meals and workouts for any past day. | M |
| FR-34 | A day runs from midnight to midnight in the user's time zone. | M |
| FR-35 | Workouts can be logged with no internet connection, and sync once the connection returns. Food search needs a connection, because the food database is too large to hold on a phone. | C |
| FR-52 | The user can log a meal by searching for foods, picking from the results and setting the amount. This works without the AI. | M |

### 4.5 Meal planning

| ID | Requirement | Priority |
|---|---|---|
| FR-11 | The system generates a 7-day meal plan that meets the user's targets and respects their dietary preferences. Meals are built from foods in the database and from the user's saved recipes. | M |
| FR-12 | The plan shows daily totals against targets. | M |
| FR-13 | The user can swap a single meal, and the plan totals update. | S |
| FR-36 | The user can save their own recipes for the plan to use. | S |
| FR-37 | The user can set plan options: meals and snacks per day, maximum cooking time, and whether meals can repeat across days. | S |
| FR-38 | The user can set calorie targets per meal (in kcal or as a share of the day) and per day (e.g. more on training days). | S |
| FR-39 | The user can mark a planned meal as eaten, which logs it. | M |
| FR-40 | The system makes a shopping list from the week's plan. | S |

### 4.6 Training

| ID | Requirement | Priority |
|---|---|---|
| FR-14 | The system generates a weekly training program based on goal, experience, equipment, training days and maximum session length. It avoids exercises that load injured body areas. | M |
| FR-15 | The user can log a workout: exercise, sets, reps and weight for strength; type, duration and distance for cardio. | M |
| FR-16 | The user can ask for the program to be adjusted (e.g. swap an exercise, change training days). | S |
| FR-41 | Exercises come from a bundled exercise library (free-exercise-db), and the user can add their own. The program only uses exercises from this list. | M |
| FR-42 | When the user hits all target reps, the next session suggests a small weight increase, which the user can change. | S |
| FR-43 | When a session is missed, the system offers to move it to another day or skip it. | S |

### 4.7 Progress

| ID | Requirement | Priority |
|---|---|---|
| FR-17 | The user can log their bodyweight. | M |
| FR-18 | The system charts bodyweight over time. | M |
| FR-19 | The system charts strength progress per exercise. | M |
| FR-20 | The system shows how often daily targets were met. | S |
| FR-21 | The system produces a weekly check-in summary with recommendations. Suggested target changes only apply once the user accepts them. | S |

### 4.8 AI trainer assistant

| ID | Requirement | Priority |
|---|---|---|
| FR-22 | A chat assistant is available on every screen. | M |
| FR-23 | The assistant answers questions using the user's own data and a shared set of reference documents chosen by the team ([reference-documents.md](reference-documents.md)). Its formulas match the ones used for targets. | M |
| FR-24 | The assistant can carry out actions in the app (log a meal, swap a meal, adjust the program). Changes appear on screen straight away. | M |
| FR-25 | The assistant asks the user to confirm before changing or deleting saved data. | M |
| FR-44 | Chat history is kept between sessions, and the user can clear it. | S |

### 4.9 Data

| ID | Requirement | Priority |
|---|---|---|
| FR-45 | The user can export all their data in a machine-readable format. | M |
| FR-47 | The user can delete their account and all their data, after confirming. This includes chat history, search index entries and AI traces. | M |

FR-45 and FR-47 are Must because UK GDPR gives users the right to a copy of their data and the right to have it erased.

### 4.10 Extra tracking

| ID | Requirement | Priority |
|---|---|---|
| FR-48 | The user can log daily water intake against a target. | C |
| FR-49 | The user can log supplements, which count towards micronutrient targets. | C |
| FR-50 | The system can send browser reminders (e.g. to log a meal or weigh in). | C |
| FR-51 | The user can log daily sleep hours and steps. | C |

## 5. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-1 | Accuracy | All nutrition values and targets are calculated by the system from the food database and formulas. AI-generated numbers are never shown to the user without being checked. |
| NFR-2 | Safety | The app shows a "not medical advice" disclaimer. Calorie targets never go below the user's BMR. The assistant declines medical questions (medication, conditions, symptoms) and refers the user to a GP or pharmacist, and doesn't give unsafe training advice. If the user is pregnant or breastfeeding, the cut goal is unavailable and the app advises seeing a doctor. If the user keeps asking for targets below the floor, the assistant refuses and points to support resources. |
| NFR-3 | Privacy | User data is stored only in the service's own infrastructure. It goes to a third-party model provider only when one is configured, and then only the text a request needs. Food search terms are never sent outside the service. |
| NFR-4 | Cost | Local development needs no paid services or cloud account. The default model is self-hosted. AI token use is recorded per user, so the cost of a paid model can be tracked. |
| NFR-5 | Portability | The chat model and the embedding model can each be switched between Ollama, Anthropic, OpenAI and OpenAI-compatible servers such as vLLM through environment variables, with no code changes ([ADR-004](adrs/adr-004-how-the-ai-model-provider-is-chosen.md)). |
| NFR-6 | Reliability | If the AI is unavailable or returns invalid output, the user sees a clear message and can still enter data by hand. |
| NFR-7 | Security | All user input and AI output is validated. Instructions hidden in user text can't cause data to be changed or deleted without the user confirming. Every request is authenticated ([ADR-003](adrs/adr-003-how-users-sign-in.md)). |
| NFR-8 | Performance | Screen data loads in under 1 second at the 95th percentile. AI replies stream as they are generated. Meal logging returns a result in under 10 seconds at the 95th percentile with the configured model. |
| NFR-9 | Quality | Every AI feature has an automated evaluation suite. It must pass for the configured model before a release, and before any change of model provider or model. |
| NFR-10 | Observability | Every AI request is traced: input, output, tool calls, errors, token use and response time. Requests that cross services carry one trace ID. Services expose health checks and metrics. |
| NFR-11 | Usability | Designed mobile-first for phone browsers, and works on desktop browsers. |
| NFR-12 | Accessibility | Meets WCAG 2.2 AA. |
| NFR-13 | Scalability | Designed for millions of users. Services hold no state between requests, so any number of copies can run behind the gateway. |
| NFR-14 | Configuration | One container image per service, and one frontend build, runs in every environment. Only environment variables differ between development and production ([ADR-005](adrs/adr-005-how-settings-differ-between-environments.md)). |
| NFR-15 | Data separation | A user can never read or change another user's data. The database enforces this, as well as the application ([ADR-002](adrs/adr-002-how-user-data-is-kept-apart.md)). |
| NFR-16 | Availability | 99.9% monthly availability for the API in production. Deploys cause no downtime. |
| NFR-17 | Fair use | Requests are rate limited per user, and AI token use is capped per user per day, so one user can't exhaust shared capacity. |
| NFR-18 | Data protection | Meets UK GDPR for health data: explicit consent (FR-54), export (FR-45) and erasure (FR-47). AI traces are deleted after a set retention period. The production database is backed up with point-in-time recovery, and restores are tested. |

## 6. Constraints

- Frontend: React + TypeScript.
- Backend: TypeScript on Node.js for `app-api`, Python for `ai-service` ([ADR-008](adrs/adr-008-which-language-and-framework-app-api-uses.md)).
- AI model: self-hosted by default (Ollama locally, vLLM in production), switchable to a cloud provider by configuration.
- Tools: open source and used in production by enterprises.
- Nutrition data: Open Food Facts, UK products at launch. More countries can be added through configuration.
- Exercise data: free-exercise-db, bundled with the app.
- Deployment: containers, run with Docker Compose locally and on Kubernetes in production. In production the frontend is served from S3 through CloudFront. The Kubernetes setup is a separate project.

## 7. Assumptions

- Production can run a self-hosted model on GPU nodes, or use a cloud provider, fast enough to meet NFR-8.
- The team chooses the nutrition and training reference documents the assistant answers from. They are listed in [reference-documents.md](reference-documents.md).

## 8. Delivery

The app is delivered in phased releases. The phases are set out in the [roadmap](plans/2026-11-29-roadmap.md).

## 9. Out of scope

- Gyms or coaches managing clients (B2B2C). See [ADR-001](adrs/adr-001-who-uses-the-app-and-where-it-runs.md).
- Admin screens in the app
- Payments and subscriptions
- Offline food search
- Body photos and measurements
- Syncing with wearables (Apple Health, Garmin, etc.)
- Full micronutrient breakdown (beyond the five in FR-4)
- Access from external AI assistants (e.g. Claude Desktop through MCP)
- Native mobile app (the API and sign-in are designed so one can be added later)
- Kubernetes manifests and cluster setup (a separate project)

## 10. Screens

| Screen | Covers |
|---|---|
| Sign in and sign up | FR-53, FR-54. Served by the identity provider |
| Today | FR-5 to FR-10, FR-29 to FR-35, FR-48, FR-49, FR-51, FR-52 |
| Plan | FR-11 to FR-16, FR-36 to FR-43 |
| Progress | FR-17 to FR-21 |
| Profile | FR-1 to FR-4, FR-27, FR-28, FR-45, FR-47, FR-50 |
| Trainer panel | FR-22 to FR-25, FR-44 |

## 11. Open questions

1. Which model runs in production, on which provider, and the GPU capacity a self-hosted model needs to meet NFR-8 at scale.
2. How long AI traces are kept (NFR-18).
