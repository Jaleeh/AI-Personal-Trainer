import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import type { DatabaseHealth } from '../src/common/health/database-health.js';
import { HealthModule } from '../src/common/health/health.module.js';
import { configureApp } from '../src/configure-app.js';

function createReachableDatabase(): DatabaseHealth {
  return { isReachable: async () => true };
}

function createUnreachableDatabase(): DatabaseHealth {
  return { isReachable: async () => false };
}

async function createApp(database: DatabaseHealth) {
  const moduleRef = await Test.createTestingModule({ imports: [HealthModule] })
    .overrideProvider(PrismaService)
    .useValue(database)
    .compile();

  return configureApp(moduleRef.createNestApplication()).init();
}

test('liveness answers 200 while the process runs', async () => {
  const app = await createApp(createUnreachableDatabase());

  const response = await request(app.getHttpServer()).get('/health/live');
  await app.close();

  expect(response.status).toBe(200);
});

test("readiness answers 503 when the database can't be reached", async () => {
  const app = await createApp(createUnreachableDatabase());

  const response = await request(app.getHttpServer()).get('/health/ready');
  await app.close();

  expect(response.status).toBe(503);
});

test('readiness answers 200 when the database can be reached', async () => {
  const app = await createApp(createReachableDatabase());

  const response = await request(app.getHttpServer()).get('/health/ready');
  await app.close();

  expect(response.status).toBe(200);
});
