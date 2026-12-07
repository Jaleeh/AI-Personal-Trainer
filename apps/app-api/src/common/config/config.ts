import { z } from 'zod';

const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'] as const;

const envSchema = z.object({
  DATABASE_URL: z.url(),
  OIDC_ISSUER_URL: z.url(),
  OIDC_JWKS_URL: z.url(),
  OIDC_AUDIENCE: z.string().min(1),
  LOG_LEVEL: z.enum(LOG_LEVELS),
});

export type Config = {
  databaseUrl: string;
  oidcIssuerUrl: string;
  oidcJwksUrl: string;
  oidcAudience: string;
  logLevel: (typeof LOG_LEVELS)[number];
};

/** Validates the environment and throws an Error naming each invalid variable. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(env);

  if (!result.success) {
    throw new Error(formatInvalidVariables(result.error));
  }

  const parsed = result.data;

  return {
    databaseUrl: parsed.DATABASE_URL,
    oidcIssuerUrl: parsed.OIDC_ISSUER_URL,
    oidcJwksUrl: parsed.OIDC_JWKS_URL,
    oidcAudience: parsed.OIDC_AUDIENCE,
    logLevel: parsed.LOG_LEVEL,
  };
}

// Names only: the rejected values can be secrets such as a database password.
function formatInvalidVariables(error: z.ZodError): string {
  const names = new Set(error.issues.map((issue) => String(issue.path[0])));

  return `Invalid environment variables: ${[...names].join(', ')}`;
}
