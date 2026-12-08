import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const KEYCLOAK_URL = 'http://localhost:8080';
// The same file Docker Compose reads, so the tests use the admin password the stack started with.
const ENV_FILE = new URL('../../../.env', import.meta.url);

export async function fetchUsersByEmail(email: string): Promise<unknown[]> {
  const token = await fetchAdminToken();
  const search = new URLSearchParams({ email, exact: 'true' });
  const response = await fetch(
    `${KEYCLOAK_URL}/admin/realms/trainer/users?${search}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  if (!response.ok) {
    throw new Error(`User search failed: HTTP ${response.status}`);
  }

  return (await response.json()) as unknown[];
}

async function fetchAdminToken(): Promise<string> {
  const password = readAdminPassword();

  const response = await fetch(
    `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`,
    {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'password',
        client_id: 'admin-cli',
        username: 'admin',
        password,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Admin sign-in failed: HTTP ${response.status}`);
  }

  const body = (await response.json()) as { access_token: string };

  return body.access_token;
}

function readAdminPassword(): string {
  if (!existsSync(ENV_FILE)) {
    throw new Error(
      'The repository .env is missing. Copy .env.example to .env and start the stack.',
    );
  }

  const password = parseEnv(
    readFileSync(ENV_FILE, 'utf8'),
  ).KEYCLOAK_ADMIN_PASSWORD;

  if (!password) {
    throw new Error(
      'KEYCLOAK_ADMIN_PASSWORD must be set in the repository .env',
    );
  }

  return password;
}
