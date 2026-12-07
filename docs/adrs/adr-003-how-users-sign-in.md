# ADR-003: How users sign in

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

Users sign up and sign in ([ADR-001](adr-001-who-uses-the-app-and-where-it-runs.md)), and every request must carry who the user is so their data stays apart ([ADR-002](adr-002-how-user-data-is-kept-apart.md)). The two services also call each other, and the assistant acts in the app on the user's behalf. Sign-in must run locally for free, and production must be able to move to a managed provider without code changes.

## Acceptance Criteria

- Uses an open standard, so the provider can change through configuration only.
- Runs locally at no cost.
- The app does not store or check passwords itself.
- When one service calls the other on a user's behalf, the call can only reach that user's data.
- Works for a native mobile app later.

## Considered Options

### Build sign-in into `app-api`

- Good: no extra service.
- Bad: password storage, reset emails, lockout and multi-factor sign-in all become our code to secure.

### Self-hosted identity provider over OpenID Connect (Keycloak)

- Good: free, widely used in enterprises, and handles sign-up, password reset and multi-factor sign-in.
- Good: OpenID Connect is a standard, so services only need the issuer URL to check tokens.
- Bad: one more service to run and upgrade.

### Managed identity provider (Amazon Cognito, Auth0)

- Good: nothing to run.
- Bad: costs money or needs a cloud account, which breaks free local development.

## Decision Outcome

Self-hosted identity provider over OpenID Connect, using Keycloak.

- The browser signs in with the authorisation code flow and PKCE, and sends the access token with every request.
- Both services check the token against the issuer's public keys. The issuer URL and audience are environment variables, so moving to Cognito or Auth0 is a configuration change.
- When one service calls the other, it forwards the user's own token. There is no shared service token with access to every user's data, so a tricked assistant can only reach the data of the user it is talking to.
- Background jobs that run with no user present (Phase 5 meal plans) need their own narrow credentials. That design belongs in the Phase 5 spec.
