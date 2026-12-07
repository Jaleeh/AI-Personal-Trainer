import {
  JwksClient,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { startIssuer, type TestIssuer } from '../support/tokens.js';

class ClaimsProvider extends JwtBearerProvider<JwtClaims> {
  constructor(options: ConstructorParameters<typeof JwtBearerProvider>[0]) {
    super(options);
  }

  protected validate(claims: JwtClaims): JwtClaims {
    return claims;
  }
}

let issuer: TestIssuer;

beforeAll(async () => {
  issuer = await startIssuer();
});

afterAll(async () => {
  await issuer.stop();
});

function createProvider(jwks: string | JwksClient = issuer.jwksUrl) {
  return new ClaimsProvider({
    jwks,
    issuer: issuer.issuerUrl,
    audience: issuer.audience,
  });
}

async function createContext(token: string) {
  const request = { headers: { authorization: `Bearer ${token}` } };

  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

test('verifies a token whose issuer host differs from the key set host', async () => {
  const provider = createProvider();
  const token = await issuer.signToken();

  const result = await provider.authenticate(await createContext(token));

  expect(result?.user.iss).toBe(issuer.issuerUrl);
});

test('hands the verified claims back as the user and as the session', async () => {
  const provider = createProvider();
  const token = await issuer.signToken({ sub: 'user-a' });

  const result = await provider.authenticate(await createContext(token));

  expect(result).toMatchObject({
    user: { sub: 'user-a' },
    session: { sub: 'user-a' },
  });
});

test('fetches the key set again when a token names an unknown kid', async () => {
  const jwks = new JwksClient(issuer.jwksUrl, { cooldown: 0 });
  const provider = createProvider(jwks);
  await provider.authenticate(await createContext(await issuer.signToken()));
  await issuer.rotateKey();
  const rotatedToken = await issuer.signToken();

  const result = await provider.authenticate(await createContext(rotatedToken));

  expect(result?.user.sub).toBe('test-user');
});

test('refuses a key set served over plain http from a non-loopback host', () => {
  const create = () =>
    new JwksClient(
      'http://keycloak:8080/realms/trainer/protocol/openid-connect/certs',
    );

  expect(create).toThrow(/https URL \(http only on loopback\)/);
});

test('does not fetch the key set until the first token is checked', () => {
  const jwks = new JwksClient(issuer.jwksUrl);

  createProvider(jwks);

  expect(jwks.fetchCount).toBe(0);
});
