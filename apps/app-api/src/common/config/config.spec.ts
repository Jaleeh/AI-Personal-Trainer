import { parseConfig } from './config.js';

type Env = Record<string, string | undefined>;

function createEnv(overrides: Env = {}): Env {
  return {
    DATABASE_URL: 'postgresql://app_api:pw@pgbouncer:6432/app',
    OIDC_ISSUER_URL: 'http://localhost:8080/realms/trainer',
    OIDC_JWKS_URL:
      'http://keycloak:8080/realms/trainer/protocol/openid-connect/certs',
    OIDC_AUDIENCE: 'trainer-api',
    LOG_LEVEL: 'INFO',
    ...overrides,
  };
}

function getParseError(env: Env): string {
  try {
    parseConfig(env);
  } catch (error) {
    return (error as Error).message;
  }
  return 'no error';
}

test('reads every setting from the environment', () => {
  const env = createEnv();

  expect(parseConfig(env)).toEqual({
    databaseUrl: 'postgresql://app_api:pw@pgbouncer:6432/app',
    oidcIssuerUrl: 'http://localhost:8080/realms/trainer',
    oidcJwksUrl:
      'http://keycloak:8080/realms/trainer/protocol/openid-connect/certs',
    oidcAudience: 'trainer-api',
    logLevel: 'INFO',
  });
});

test('names a missing audience', () => {
  const env = createEnv({ OIDC_AUDIENCE: undefined });

  expect(() => parseConfig(env)).toThrow(/OIDC_AUDIENCE/);
});

test('names a database URL that is not a URL', () => {
  const env = createEnv({ DATABASE_URL: 'not a url' });

  expect(() => parseConfig(env)).toThrow(/DATABASE_URL/);
});

test('names every invalid setting, not only the first', () => {
  const env = createEnv({ LOG_LEVEL: 'LOUD', OIDC_AUDIENCE: '' });

  expect(getParseError(env)).toBe(
    'Invalid environment variables: OIDC_AUDIENCE, LOG_LEVEL',
  );
});

test('keeps the rejected value out of the error message', () => {
  const env = createEnv({ DATABASE_URL: 'secret-pw not a url' });

  const message = getParseError(env);

  expect(message).toBe('Invalid environment variables: DATABASE_URL');
});
