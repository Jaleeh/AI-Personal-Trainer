import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  SignJWT,
  exportJWK,
  generateKeyPair,
  type CryptoKey,
  type JWK,
} from 'jose';

const ALGORITHM = 'RS256';
const AUDIENCE = 'test-audience';
const TOKEN_LIFETIME_SECONDS = 300;
// Keycloak sends the consent time as epoch milliseconds in a string.
export const CONSENT_AT = '1767225600000';

export type TestIssuer = {
  issuerUrl: string;
  jwksUrl: string;
  audience: string;
  signToken(claims?: Record<string, unknown>): Promise<string>;
  rotateKey(): Promise<void>;
  stop(): Promise<void>;
};

type SigningKey = { kid: string; privateKey: CryptoKey; publicJwk: JWK };

/**
 * Serves a JWKS on 127.0.0.1 and names the issuer localhost, like the local
 * stack where the browser and the containers reach Keycloak by different hosts.
 */
export async function startIssuer(): Promise<TestIssuer> {
  let keyCount = 0;
  let current = await createSigningKey(keyCount);
  const server = createServer((request, response) => {
    if (request.url !== '/jwks') {
      response.writeHead(404).end();
      return;
    }

    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ keys: [current.publicJwk] }));
  });
  const port = await listen(server);
  const issuerUrl = `http://localhost:${port}/realms/test`;

  return {
    issuerUrl,
    jwksUrl: `http://127.0.0.1:${port}/jwks`,
    audience: AUDIENCE,
    signToken: (claims = {}) => {
      const issuedAt = Math.floor(Date.now() / 1000);

      return new SignJWT({
        iss: issuerUrl,
        aud: AUDIENCE,
        sub: 'test-user',
        iat: issuedAt,
        exp: issuedAt + TOKEN_LIFETIME_SECONDS,
        health_data_consent_at: CONSENT_AT,
        ...claims,
      })
        .setProtectedHeader({ alg: ALGORITHM, kid: current.kid })
        .sign(current.privateKey);
    },
    rotateKey: async () => {
      keyCount += 1;
      current = await createSigningKey(keyCount);
    },
    stop: () => close(server),
  };
}

async function createSigningKey(index: number): Promise<SigningKey> {
  const { privateKey, publicKey } = await generateKeyPair(ALGORITHM);
  const kid = `test-key-${index}`;
  const publicJwk = { ...(await exportJWK(publicKey)), kid, alg: ALGORITHM };

  return { kid, privateKey, publicJwk };
}

function listen(server: Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () =>
      resolve((server.address() as AddressInfo).port),
    );
  });
}

function close(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections();
  });
}
