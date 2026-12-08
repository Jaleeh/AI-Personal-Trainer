import { parseConfig } from './config.js';

type Env = Record<string, string | undefined>;

function createEnv(overrides: Env = {}): Env {
  return {
    DATABASE_URL: 'postgresql://app_api:pw@pgbouncer:6432/app',
    OIDC_ISSUER_URL: 'http://localhost:8080/realms/trainer',
    OIDC_JWKS_URL:
      'https://keycloak:8443/realms/trainer/protocol/openid-connect/certs',
    OIDC_AUDIENCE: 'trainer-api',
    LOG_LEVEL: 'INFO',
    ...overrides,
  };
}

test('reads every setting from the environment', () => {
  const env = createEnv();

  expect(parseConfig(env)).toEqual({
    databaseUrl: 'postgresql://app_api:pw@pgbouncer:6432/app',
    oidcIssuerUrl: 'http://localhost:8080/realms/trainer',
    oidcJwksUrl:
      'https://keycloak:8443/realms/trainer/protocol/openid-connect/certs',
    oidcAudience: 'trainer-api',
    logLevel: 'INFO',
    apiDocsEnabled: false,
  });
});

test('turns the API docs on when API_DOCS_ENABLED is true', () => {
  const env = createEnv({ API_DOCS_ENABLED: 'true' });

  expect(parseConfig(env).apiDocsEnabled).toBe(true);
});

test('names an API_DOCS_ENABLED that is not true or false', () => {
  const env = createEnv({ API_DOCS_ENABLED: 'maybe' });

  expect(() => parseConfig(env)).toThrow(/API_DOCS_ENABLED/);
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

  expect(() => parseConfig(env)).toThrow(
    new Error('Invalid environment variables: OIDC_AUDIENCE, LOG_LEVEL'),
  );
});

test('keeps the rejected value out of the error message', () => {
  const env = createEnv({ DATABASE_URL: 'secret-pw not a url' });

  expect(() => parseConfig(env)).toThrow(
    new Error('Invalid environment variables: DATABASE_URL'),
  );
});
