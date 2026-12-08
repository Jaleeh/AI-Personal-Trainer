import { z } from 'zod';

const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'] as const;

const envSchema = z
  .object({
    DATABASE_URL: z.url(),
    OIDC_ISSUER_URL: z.url(),
    OIDC_JWKS_URL: z.url(),
    OIDC_AUDIENCE: z.string().min(1),
    LOG_LEVEL: z.enum(LOG_LEVELS),
    API_DOCS_ENABLED: z.stringbool().default(false),
  })
  .transform((env) => ({
    databaseUrl: env.DATABASE_URL,
    oidcIssuerUrl: env.OIDC_ISSUER_URL,
    oidcJwksUrl: env.OIDC_JWKS_URL,
    oidcAudience: env.OIDC_AUDIENCE,
    logLevel: env.LOG_LEVEL,
    apiDocsEnabled: env.API_DOCS_ENABLED,
  }));

export type Config = z.output<typeof envSchema>;

/** Validates the environment and throws an Error naming each invalid variable. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(env);

  if (!result.success) {
    throw new Error(formatInvalidVariables(result.error));
  }

  return result.data;
}

// Names only: the rejected values can be secrets such as a database password.
function formatInvalidVariables(error: z.ZodError): string {
  const names = new Set(error.issues.map((issue) => String(issue.path[0])));

  return `Invalid environment variables: ${[...names].join(', ')}`;
}
