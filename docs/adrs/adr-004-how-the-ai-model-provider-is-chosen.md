# ADR-004: How the AI model provider is chosen

Date: 2026-12-06

Status: Accepted

## Context and Problem Statement

The default model runs self-hosted through Ollama, so local development is free and no data goes to a third party. Production may need a cloud model, such as Anthropic's Claude or OpenAI, for quality or capacity. Switching between them must not need code changes (NFR-5), and the same applies to the embedding model used for document search.

## Acceptance Criteria

- The chat model and the embedding model can each change through environment variables alone.
- Supports at least Ollama, Anthropic and OpenAI.
- Structured output and tool calling work the same way for every supported provider.
- A model change cannot reach production without passing the eval suites (NFR-9).

## Considered Options

### Ollama only

- Good: simplest, and nothing leaves our infrastructure.
- Bad: fails NFR-5, and ties production quality to what a self-hosted model can do.

### Our own provider interface

- Good: full control.
- Bad: rewrites what the AI framework already provides, including structured output and tool calling for each provider.

### The AI framework's provider-agnostic model interface, chosen by configuration

LangChain, already in the stack, creates a chat model or embedding model from a provider name and model name.

- Good: no extra code or service. Structured output and tool calling share one interface across providers.
- Good: Langfuse tracing works the same for every provider.
- Bad: provider-specific features, such as prompt caching, need care to keep behind the shared interface.

### A separate model gateway service (for example LiteLLM proxy)

- Good: central keys, budgets and usage reports across many apps.
- Bad: one more service, and this project has a single app calling models.

## Decision Outcome

The AI framework's provider-agnostic model interface, chosen by configuration.

- `ai-service` builds its chat and embedding models from environment variables: provider, model name, base URL and API key. Ollama needs no API key. Cloud providers read theirs from a secret.
- Each eval suite runs against the configured model, and must pass before that model is used in production. Changing provider or model counts as a release.
- Changing the embedding model means reindexing the reference documents, because vectors from different models cannot be mixed.
- A separate model gateway is worth revisiting if more apps start calling models.
