# ADR-006: How self-hosted models are served in production

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

[ADR-004](adr-004-how-the-ai-model-provider-is-chosen.md) lets the model provider change through configuration. When production uses a self-hosted model rather than a cloud provider, something has to serve it to many users at once on GPU nodes in Kubernetes. The project uses open-source tools that enterprises run in production.

## Acceptance Criteria

- Open source, with no paid tier needed for production use.
- Serves many requests at once on shared GPUs, fast enough for NFR-8 at scale.
- Runs on Kubernetes, with health checks and metrics.
- `ai-service` reaches it through an API it already supports, so switching needs only environment variables.
- Local development still works on a laptop without an NVIDIA GPU.

## Considered Options

### Ollama everywhere

- Good: one runtime in every environment, and easy to run on a Mac.
- Bad: built for a single machine and a single user. It isn't designed to batch many users' requests onto shared GPUs.

### vLLM in production, Ollama locally

- Good: open source (Apache 2.0) and widely used for production serving. Red Hat ships it as its supported inference server.
- Good: batches requests from many users onto shared GPUs, and has a Kubernetes production stack.
- Good: exposes an OpenAI-compatible API, so `ai-service` reaches it through the existing OpenAI provider with a different base URL.
- Bad: needs a server GPU (NVIDIA, AMD or Intel), so it doesn't run on a Mac. Locally and in production, the model runs on different runtimes.

### NVIDIA Triton with TensorRT-LLM

- Good: very fast on NVIDIA hardware.
- Bad: tied to NVIDIA GPUs, and more complex to build and run models for.

## Decision Outcome

vLLM in production, Ollama locally.

- Production sets the OpenAI provider and points its base URL at the vLLM service. Nothing in the code knows it is vLLM.
- vLLM must be started with tool calling enabled for the chosen model, because the meal parser and the assistant depend on structured output and tool calls.
- The local and production runtimes differ, so the eval suites (NFR-9) run against the vLLM-served model before release. A pass on Ollama locally isn't enough.
- How vLLM is deployed and scaled on the cluster belongs to the Kubernetes project.
