import { defineConfig } from 'prisma/config';

const URL_VARIABLE = 'DATABASE_DIRECT_URL';

// `prisma generate` needs no database, so only `migrate` requires the URL.
function getDirectUrl(): string {
  const url = process.env[URL_VARIABLE] ?? '';
  const isMigrating = process.argv.includes('migrate');

  if (isMigrating && url === '') {
    throw new Error(`${URL_VARIABLE} must be set to run migrations`);
  }

  return url;
}

export default defineConfig({
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: getDirectUrl() },
});
