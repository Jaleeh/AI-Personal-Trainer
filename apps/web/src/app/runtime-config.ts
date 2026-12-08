import { z } from 'zod';

const CONFIG_PATH = '/config.json';

// The CSP forbids eval, so Zod must not try to compile parsers with Function().
z.config({ jitless: true });

const runtimeConfigSchema = z.object({
  oidcIssuerUrl: z.url(),
  oidcClientId: z.string().min(1),
});

export type RuntimeConfig = z.infer<typeof runtimeConfigSchema>;

export async function fetchRuntimeConfig(): Promise<RuntimeConfig> {
  const response = await fetch(CONFIG_PATH, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Could not load ${CONFIG_PATH}: HTTP ${response.status}`);
  }

  return parseRuntimeConfig(await response.json());
}

function parseRuntimeConfig(body: unknown): RuntimeConfig {
  const result = runtimeConfigSchema.safeParse(body);

  if (!result.success) {
    const badFields = result.error.issues
      .map((issue) => issue.path.join('.'))
      .join(', ');
    throw new Error(`Invalid ${CONFIG_PATH}: check ${badFields}`);
  }

  return result.data;
}
