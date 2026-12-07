import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../src/configure-app.js';
import { DATABASE_HEALTH } from '../src/common/health/database-health.js';
import { HealthModule } from '../src/common/health/health.module.js';

async function createApp(isDatabaseReachable: boolean) {
  const moduleRef = await Test.createTestingModule({ imports: [HealthModule] })
    .overrideProvider(DATABASE_HEALTH)
    .useValue({ isReachable: async () => isDatabaseReachable })
    .compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);

  return app.init();
}

let app: INestApplication;

afterEach(async () => {
  await app.close();
});

test('liveness answers 200 while the process runs', async () => {
  app = await createApp(false);

  const response = await request(app.getHttpServer()).get('/health/live');

  expect(response.status).toBe(200);
});

test("readiness answers 503 when the database can't be reached", async () => {
  app = await createApp(false);

  const response = await request(app.getHttpServer()).get('/health/ready');

  expect(response.status).toBe(503);
});

test('readiness answers 200 when the database can be reached', async () => {
  app = await createApp(true);

  const response = await request(app.getHttpServer()).get('/health/ready');

  expect(response.status).toBe(200);
});
