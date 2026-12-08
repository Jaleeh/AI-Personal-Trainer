import { afterEach, expect, test, vi } from 'vitest';
import { fetchRuntimeConfig } from './runtime-config';

afterEach(() => {
  vi.unstubAllGlobals();
});

function createConfigResponse(body: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubConfigFetch(response: Response): void {
  vi.stubGlobal('fetch', () => Promise.resolve(response));
}

test('reads the issuer and client id from config.json', async () => {
  stubConfigFetch(
    createConfigResponse({
      oidcIssuerUrl: 'http://localhost:8080/realms/trainer',
      oidcClientId: 'trainer-web',
    }),
  );

  const config = await fetchRuntimeConfig();

  expect(config).toEqual({
    oidcIssuerUrl: 'http://localhost:8080/realms/trainer',
    oidcClientId: 'trainer-web',
  });
});

test('names a missing client id', async () => {
  stubConfigFetch(
    createConfigResponse({
      oidcIssuerUrl: 'http://localhost:8080/realms/trainer',
    }),
  );

  const result = fetchRuntimeConfig();

  await expect(result).rejects.toThrow('oidcClientId');
});
