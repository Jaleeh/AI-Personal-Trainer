# ADR-007: How AWS services are emulated locally

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

Production runs on AWS. The app uses two AWS-only services: S3 for reference documents and SQS for the meal plan job queue (Phase 5). Local development must run without an AWS account ([ADR-001](adr-001-who-uses-the-app-and-where-it-runs.md)), the same code must work in both places with only environment variables changed ([ADR-005](adr-005-how-settings-differ-between-environments.md)), and the project uses open-source tools.

## Acceptance Criteria

- Open source, and runs with no account or token.
- Emulates S3 and SQS, including SQS dead-letter queues and visibility timeouts.
- The AWS SDK reaches it through an endpoint URL set by environment variable.
- Actively maintained.

## Considered Options

### LocalStack (Hobby plan)

- Good: mature, with wide service coverage and Terraform support.
- Bad: not open source. It ships as a single image that needs an auth token, so every developer needs a LocalStack account.

### AWS Emulator

AWS's own local emulator of its APIs, released in 2026.

- Good: open source (CC0, with vendored code under Apache 2.0), published by AWS, and needs no account.
- Good: its published fidelity tests cover S3 objects and SQS sending, receiving, visibility timeouts and dead-letter queues.
- Good: reached through `AWS_ENDPOINT_URL`, like any AWS endpoint.
- Bad: new, and its Terraform support varies by service.
- Bad: no prebuilt container image, so the project builds one from AWS's Dockerfile. Resources live in memory and are lost when it stops.

### A separate open-source tool per service (for example ElasticMQ for SQS, an S3-compatible store for S3)

- Good: each is mature.
- Bad: two extra services, each with its own gaps against real AWS behaviour.

## Decision Outcome

AWS Emulator.

- Locally, `AWS_ENDPOINT_URL` points at the emulator. In production it is unset, so the SDK talks to AWS.
- The emulator runs over HTTPS with its own certificate, so the local environment also sets `AWS_CA_BUNDLE`.
- Resources are in memory, so local start-up creates the bucket and queue each time.
- The emulator does not check IAM policies. Access policies are tested against real AWS, not locally.
- Whether Terraform can create the S3 and SQS resources in the emulator is checked during Phase 1 setup.
