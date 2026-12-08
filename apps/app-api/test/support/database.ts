import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import {
  GenericContainer,
  Network,
  Wait,
  type StartedNetwork,
  type StartedTestContainer,
} from 'testcontainers';

const run = promisify(execFile);

const DATABASE = 'app';
const POSTGRES_ALIAS = 'postgres';
const APP_OWNER_PASSWORD = 'test-app-owner-password';
const APP_API_PASSWORD = 'test-app-api-password';
const PGBOUNCER_PORT = 6432;
const PGBOUNCER_IMAGE = 'edoburu/pgbouncer:v1.26.1-p0';
const ROLES_SCRIPT = fileURLToPath(
  new URL(
    '../../../../infra/postgres/init/01-create-roles.sh',
    import.meta.url,
  ),
);
const APP_API_DIR = fileURLToPath(new URL('../../', import.meta.url));
const PRISMA_CLI = `${APP_API_DIR}node_modules/.bin/prisma`;

export type TestDatabase = {
  appApiUrl: string;
  ownerUrl: string;
  stop(): Promise<void>;
};

type TestDatabaseOptions = { poolSize?: number };

/** Starts Postgres and PgBouncer like Compose does, and applies the migrations as `app_owner`. */
export async function startDatabase({
  poolSize = 10,
}: TestDatabaseOptions = {}): Promise<TestDatabase> {
  const network = await new Network().start();
  const [postgres, pgbouncer] = await startContainers(network, poolSize);
  const stop = () => stopAll({ containers: [pgbouncer, postgres], network });
  const ownerUrl = toUrl({
    user: 'app_owner',
    password: APP_OWNER_PASSWORD,
    container: postgres,
    port: 5432,
  });

  try {
    await migrate(ownerUrl);
  } catch (error) {
    await stop();
    throw error;
  }

  return {
    ownerUrl,
    appApiUrl: toUrl({
      user: 'app_api',
      password: APP_API_PASSWORD,
      container: pgbouncer,
      port: PGBOUNCER_PORT,
    }),
    stop,
  };
}

async function startContainers(
  network: StartedNetwork,
  poolSize: number,
): Promise<[StartedTestContainer, StartedTestContainer]> {
  const results = await Promise.allSettled([
    startPostgres(network),
    startPgBouncer(network, poolSize),
  ]);
  const [postgres, pgbouncer] = results;

  if (postgres.status === 'fulfilled' && pgbouncer.status === 'fulfilled') {
    return [postgres.value, pgbouncer.value];
  }

  const started = results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : [],
  );
  const failure = results.find((result) => result.status === 'rejected');
  await stopAll({ containers: started, network });

  throw failure?.reason;
}

async function stopAll({
  containers,
  network,
}: {
  containers: StartedTestContainer[];
  network: StartedNetwork;
}): Promise<void> {
  try {
    await Promise.all(containers.map((container) => container.stop()));
  } finally {
    await network.stop();
  }
}

async function migrate(ownerUrl: string): Promise<void> {
  await run(PRISMA_CLI, ['migrate', 'deploy'], {
    cwd: APP_API_DIR,
    env: { ...process.env, DATABASE_DIRECT_URL: ownerUrl },
  });
}

function startPostgres(network: StartedNetwork): Promise<StartedTestContainer> {
  return new PostgreSqlContainer('postgres:17')
    .withDatabase(DATABASE)
    .withNetwork(network)
    .withNetworkAliases(POSTGRES_ALIAS)
    .withCommand(['postgres', '-c', 'wal_level=logical'])
    .withEnvironment({
      APP_OWNER_PASSWORD,
      APP_API_PASSWORD,
    })
    .withCopyFilesToContainer([
      {
        source: ROLES_SCRIPT,
        target: '/docker-entrypoint-initdb.d/01-create-roles.sh',
        mode: 0o755,
      },
    ])
    .start();
}

function startPgBouncer(
  network: StartedNetwork,
  poolSize: number,
): Promise<StartedTestContainer> {
  return new GenericContainer(PGBOUNCER_IMAGE)
    .withNetwork(network)
    .withEnvironment({
      DB_HOST: POSTGRES_ALIAS,
      DB_PORT: '5432',
      DB_NAME: DATABASE,
      DB_USER: 'app_api',
      DB_PASSWORD: APP_API_PASSWORD,
      LISTEN_PORT: String(PGBOUNCER_PORT),
      POOL_MODE: 'transaction',
      AUTH_TYPE: 'scram-sha-256',
      DEFAULT_POOL_SIZE: String(poolSize),
    })
    .withExposedPorts(PGBOUNCER_PORT)
    .withWaitStrategy(Wait.forListeningPorts())
    .start();
}

function toUrl({
  user,
  password,
  container,
  port,
}: {
  user: string;
  password: string;
  container: StartedTestContainer;
  port: number;
}): string {
  return `postgresql://${user}:${password}@${container.getHost()}:${container.getMappedPort(port)}/${DATABASE}`;
}
