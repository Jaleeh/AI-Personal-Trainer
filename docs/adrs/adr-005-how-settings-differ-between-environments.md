# ADR-005: How settings differ between environments

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

The app runs locally with Docker Compose. In production the services run on Kubernetes, and the frontend is served from S3 through CloudFront. Builds that differ per environment, or code that branches on the environment name, mean production runs something that was never tested locally. The only difference between environments should be configuration supplied at start-up.

## Acceptance Criteria

- One container image per service, and one frontend build, used unchanged in every environment.
- Every setting that differs between environments is an environment variable.
- No code checks which environment it is running in.
- Secrets never live in the repository or the image.
- The frontend follows the same rule, even though it runs in the browser and is not a container in production.

## Considered Options

### Configuration files per environment, committed to the repository

- Good: easy to see every value.
- Bad: secrets drift into the repository, and adding an environment needs a code change.

### A separate build per environment

- Good: common for single-page apps, which read settings at build time.
- Bad: production runs a build that was never tested locally.

### Environment variables only, one image everywhere

- Good: the standard for containers (the twelve-factor app), and native to both Docker Compose and Kubernetes.
- Good: secrets come from the platform: a local `.env` file, or a Kubernetes Secret in production.
- Bad: the frontend needs a small runtime config step, because browsers cannot read environment variables.

## Decision Outcome

Environment variables only, one image everywhere.

- Services read and validate all settings at start-up, and refuse to start if one is missing or invalid.
- Behaviour that differs between environments gets its own named variable (for example the model provider), never an environment name check.
- A committed `.env.example` lists every variable with a safe local value. The full list is in [deployment.md](../deployment.md).
- The frontend calls the API on its own origin, so it needs no API URL. The few values it does need, such as the sign-in issuer and client ID, are served at runtime as `/config.json`. The browser reads it before the app loads.
- In production the frontend's built files are uploaded to S3 and served through CloudFront. CloudFront is the single domain for the browser: it sends `/api/*` and `/ai/*` to the gateway and everything else to S3. The deploy step writes `/config.json` for each environment, and the Content Security Policy is set in that environment's CloudFront response headers policy. CloudFront scales without frontend pods, serves users from nearby locations, and costs little at low traffic. An nginx container in Kubernetes was the alternative. It keeps one image everywhere, but every request goes to one region and the pods run all the time.
- Locally, S3 and CloudFront can't run, so an nginx container serves the same build behind the gateway and writes `/config.json` and the Content Security Policy from environment variables when it starts. The security headers, Content Security Policy, fallback to `index.html` and cache rules are therefore set in two places, nginx and CloudFront. End-to-end smoke tests run against each environment after a deploy, so the two can't drift apart unnoticed.
- Services read secrets from environment variables and never call a secrets store directly. How production fills them (for example from AWS Secrets Manager) belongs to the Kubernetes project.
