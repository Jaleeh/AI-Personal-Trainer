import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import pg from 'pg';
import { PrismaService } from '../../src/common/database/prisma.service.js';
import { startDatabase, type TestDatabase } from '../support/database.js';

const run = promisify(execFile);

const SCRATCH_SCHEMA = `
datasource db {
  provider = "postgresql"
}

model Note {
  id     Int    @id
  userId String @map("user_id")

  @@policy("own", for: all, to: app_api, using: "user_id = current_setting('app.current_user_id', true)")
}
`;

const SCRATCH_TABLE_SQL = `
create table note (id int primary key, user_id text not null);
insert into note values (1, 'user-a'), (2, 'user-b');
alter table note enable row level security;
alter table note force row level security;
create policy own on note
  using (user_id = current_setting('app.current_user_id', true))
  with check (user_id = current_setting('app.current_user_id', true));
`;

let database: TestDatabase;
let prisma: PrismaService;

beforeAll(async () => {
  database = await startDatabase();
  prisma = new PrismaService({ databaseUrl: database.appApiUrl });
}, 120_000);

afterAll(async () => {
  await prisma.$disconnect();
  await database.stop();
});

async function validateScratchSchema(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'prisma-learning-'));
  const schemaPath = join(directory, 'schema.prisma');
  await writeFile(schemaPath, SCRATCH_SCHEMA);

  try {
    await run('pnpm', ['exec', 'prisma', 'validate', '--schema', schemaPath]);
    return '';
  } catch (error) {
    return (
      String((error as { stdout?: string }).stdout) +
      String((error as { stderr?: string }).stderr)
    );
  } finally {
    await rm(directory, { recursive: true });
  }
}

async function createScratchTableAsOwner(): Promise<void> {
  const owner = new pg.Client({ connectionString: database.ownerUrl });
  await owner.connect();
  await owner.query(SCRATCH_TABLE_SQL);
  await owner.end();
}

test('rejects row-level security policies in the schema, so they need raw SQL in a migration', async () => {
  const output = await validateScratchSchema();

  expect(output).toContain('Attribute not known: "@policy"');
});

test('hides other users rows from app_api once a raw SQL migration forces a policy', async () => {
  await createScratchTableAsOwner();

  const rows = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.current_user_id', ${'user-a'}, true)`;
    return tx.$queryRaw<{ id: number }[]>`select id from note`;
  });

  expect(rows).toEqual([{ id: 1 }]);
});

test('runs an interactive transaction through PgBouncer in transaction mode', async () => {
  const rows = await prisma.$transaction(
    async (tx) => tx.$queryRaw<{ one: number }[]>`select 1 as one`,
  );

  expect(rows).toEqual([{ one: 1 }]);
});
