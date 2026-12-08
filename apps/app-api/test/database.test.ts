import type { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { withUser } from '../src/common/database/with-user.js';
import { startDatabase, type TestDatabase } from './support/database.js';

let database: TestDatabase;
let prisma: PrismaService;

beforeAll(async () => {
  database = await startDatabase({ poolSize: 1 });
  prisma = new PrismaService({
    databaseUrl: database.appApiUrl,
    maxConnections: 1,
  });
}, 120_000);

afterAll(async () => {
  await prisma.$disconnect();
  await database.stop();
});

async function readCurrentUser(tx: Prisma.TransactionClient): Promise<string> {
  const [row] = await tx.$queryRaw<{ user_id: string | null }[]>`
    select current_setting('app.current_user_id', true) as user_id`;

  return row.user_id ?? '';
}

test('sets the current user for the length of one transaction', async () => {
  const seen = await withUser(prisma, {
    userId: 'user-a',
    work: readCurrentUser,
  });

  expect(seen).toBe('user-a');
});

test('leaves no current user on the next transaction of a pooled connection', async () => {
  await withUser(prisma, { userId: 'user-a', work: readCurrentUser });

  const seen = await prisma.$transaction((tx) => readCurrentUser(tx));

  expect(seen).toBe('');
});

test('runs as a role that is neither a superuser nor able to bypass row-level security', async () => {
  const [role] = await prisma.$queryRaw<
    { rolsuper: boolean; rolbypassrls: boolean }[]
  >`select rolsuper, rolbypassrls from pg_roles where rolname = current_user`;

  expect(role).toEqual({ rolsuper: false, rolbypassrls: false });
});

test('reports ready when the database can be reached', async () => {
  const isReachable = await prisma.isReachable();

  expect(isReachable).toBe(true);
});
