import { Test } from '@nestjs/testing';
import request from 'supertest';
import { serveApiDocs } from '../src/api-docs.js';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { HealthModule } from '../src/common/health/health.module.js';
import { configureApp } from '../src/configure-app.js';

async function createApp() {
  const moduleRef = await Test.createTestingModule({ imports: [HealthModule] })
    .overrideProvider(PrismaService)
    .useValue({ isReachable: async () => true })
    .compile();
  const app = configureApp(moduleRef.createNestApplication());
  serveApiDocs(app);

  return app.init();
}

async function getPath(path: string) {
  const app = await createApp();

  try {
    return await request(app.getHttpServer()).get(path);
  } finally {
    await app.close();
  }
}

test('serves the docs page at /api/docs', async () => {
  const response = await getPath('/api/docs');

  expect(response.status).toBe(200);
  expect(response.text).toContain('Swagger UI');
});

test('serves the OpenAPI document with the routes at /api/docs-json', async () => {
  const response = await getPath('/api/docs-json');

  expect(response.body.paths).toHaveProperty('/health/ready');
});
