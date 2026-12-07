import { Controller, Get } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../src/common/auth/auth.module.js';
import {
  CurrentUser,
  type AuthUser,
} from '../src/common/auth/current-user.decorator.js';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { HealthModule } from '../src/common/health/health.module.js';
import { configureApp } from '../src/configure-app.js';
import { startIssuer, type TestIssuer } from './support/tokens.js';

@Controller('probe')
class ProbeController {
  @Get()
  getUser(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}

let issuer: TestIssuer;

beforeAll(async () => {
  issuer = await startIssuer();
});

afterAll(async () => {
  await issuer.stop();
});

async function createApp() {
  const settings = {
    oidcIssuerUrl: issuer.issuerUrl,
    oidcJwksUrl: issuer.jwksUrl,
    oidcAudience: issuer.audience,
  };
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => settings],
      }),
      AuthModule.forRoot({ jwksCooldown: 0 }),
      HealthModule,
    ],
    controllers: [ProbeController],
  })
    .overrideProvider(PrismaService)
    .useValue({ isReachable: async () => true })
    .compile();

  return configureApp(moduleRef.createNestApplication()).init();
}

async function getProbe(token?: string) {
  const app = await createApp();
  const agent = request(app.getHttpServer()).get('/api/probe');
  const response = await (token
    ? agent.auth(token, { type: 'bearer' })
    : agent);
  await app.close();

  return response;
}

function pastSeconds(seconds: number): number {
  return Math.floor(Date.now() / 1000) - seconds;
}

test('rejects a request with no token', async () => {
  const response = await getProbe();

  expect(response.status).toBe(401);
});

test('rejects a token from another issuer', async () => {
  const token = await issuer.signToken({
    iss: 'http://localhost/realms/other',
  });

  const response = await getProbe(token);

  expect(response.status).toBe(401);
});

test('rejects a token for another audience', async () => {
  const token = await issuer.signToken({ aud: 'another-api' });

  const response = await getProbe(token);

  expect(response.status).toBe(401);
});

test('rejects an expired token', async () => {
  const token = await issuer.signToken({ exp: pastSeconds(60) });

  const response = await getProbe(token);

  expect(response.status).toBe(401);
});

test('rejects a token without health data consent', async () => {
  const token = await issuer.signToken({ health_data_consent_at: '' });

  const response = await getProbe(token);

  expect(response.status).toBe(403);
});

test('does not echo the token in a rejection', async () => {
  const token = await issuer.signToken({ aud: 'another-api' });

  const response = await getProbe(token);

  expect(response.text).not.toContain(token);
});

test('gives the token subject as the user id', async () => {
  const token = await issuer.signToken({ sub: 'user-a' });

  const response = await getProbe(token);

  expect(response.body).toEqual({ id: 'user-a' });
});

test("accepts a token signed after the issuer's key changes", async () => {
  const app = await createApp();
  await request(app.getHttpServer())
    .get('/api/probe')
    .auth(await issuer.signToken(), { type: 'bearer' });
  await issuer.rotateKey();
  const rotatedToken = await issuer.signToken();

  const response = await request(app.getHttpServer())
    .get('/api/probe')
    .auth(rotatedToken, { type: 'bearer' });
  await app.close();

  expect(response.status).toBe(200);
});

test('serves health checks without a token', async () => {
  const app = await createApp();

  const response = await request(app.getHttpServer()).get('/health/live');
  await app.close();

  expect(response.status).toBe(200);
});
