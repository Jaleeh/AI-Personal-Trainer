# ADR-001: Who uses the app and where it runs

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

The app plans meals and training and holds health data. Who uses it and where it runs decide where that data lives, the privacy and data protection duties that follow, and how much of a production system has to be built. The project also practises how companies build products at scale, so choices that depend on scale need one shared rule.

## Acceptance Criteria

- Gives one rule for choices that depend on scale.
- Many independent users can sign up and use the app, with no user able to see another's data.
- The same build runs on a developer's laptop and in production.
- Local development stays free and needs no cloud account.
- The design does not rule out a native mobile app later.

## Considered Options

### One user on their own machine

- Good: simplest privacy story. Data never leaves the machine.
- Good: fewest moving parts.
- Bad: no sign-in, no user separation and no hosting, so it skips most of what a production product needs.

### Hosted for individual consumers (B2C)

Each person signs up for themselves and sees only their own data.

- Good: matches how consumer fitness apps work.
- Good: one level of separation (the user) keeps the data model simple.
- Bad: user data is held by the service, which brings data protection duties (UK GDPR, health data).

### Hosted for businesses and their clients (B2B2C)

Gyms or coaches hold accounts and manage their own clients.

- Good: supports coaching businesses.
- Bad: adds an organisation level, roles (coach, client) and sharing rules to every table, screen and permission check.
- Bad: no requirement needs it yet.

## Decision Outcome

Hosted for individual consumers (B2C).

The app is a hosted web service. Each user signs up and owns their own data. Production runs on AWS, with the services on Kubernetes and the frontend served from S3 through CloudFront. Local development runs the same builds with Docker Compose. How user data is kept apart is covered in [ADR-002](adr-002-how-user-data-is-kept-apart.md).

When a choice depends on scale, pick what a product with millions of users would need, and use it only where the workload calls for it at that scale. For example, the reference document import stays a manual job, because its input is a short, shared list that does not grow with users.

B2B2C can be added later by putting an organisation level above the user. Nothing in this decision blocks that.
