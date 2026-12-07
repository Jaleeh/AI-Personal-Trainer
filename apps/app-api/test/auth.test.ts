import { Controller, Get } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { SignJWT, UnsecuredJWT } from 'jose';
import request from 'supertest';
import { AuthModule } from '../src/common/auth/auth.module.js';
import {
  CurrentUser,
  type AuthUser,
} from '../src/common/auth/current-user.decorator.js';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { HealthModule } from '../src/common/health/health.module.js';
import { configureApp } from '../src/configure-app.js';
import { CONSENT_AT, startIssuer, type TestIssuer } from './support/tokens.js';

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

async function getProbe() {
  const app = await createApp();
  const response = await request(app.getHttpServer()).get('/api/probe');
  await app.close();

  return response;
}

async function getProbeWithToken(token: string) {
  const app = await createApp();
  const response = await request(app.getHttpServer())
    .get('/api/probe')
    .auth(token, { type: 'bearer' });
  await app.close();

  return response;
}

async function createHmacToken(): Promise<string> {
  const secret = new TextEncoder().encode(
    'a-shared-secret-of-at-least-32-bytes!',
  );

  return new SignJWT({
    iss: issuer.issuerUrl,
    aud: issuer.audience,
    sub: 'user-a',
    health_data_consent_at: CONSENT_AT,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('5m')
    .sign(secret);
}

function createUnsignedToken(): string {
  return new UnsecuredJWT({
    iss: issuer.issuerUrl,
    aud: issuer.audience,
    sub: 'user-a',
    health_data_consent_at: CONSENT_AT,
  })
    .setExpirationTime('5m')
    .encode();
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

  const response = await getProbeWithToken(token);

  expect(response.status).toBe(401);
});

test('rejects a token for another audience', async () => {
  const token = await issuer.signToken({ aud: 'another-api' });

  const response = await getProbeWithToken(token);

  expect(response.status).toBe(401);
});

test('rejects an expired token', async () => {
  const token = await issuer.signToken({ exp: pastSeconds(60) });

  const response = await getProbeWithToken(token);

  expect(response.status).toBe(401);
});

test('rejects a token without a subject', async () => {
  const token = await issuer.signToken({ sub: undefined });

  const response = await getProbeWithToken(token);

  expect(response.status).toBe(401);
});

test('rejects a token without health data consent', async () => {
  const token = await issuer.signToken({ health_data_consent_at: undefined });

  const response = await getProbeWithToken(token);

  expect(response.status).toBe(403);
});

test('rejects a token with an empty health data consent', async () => {
  const token = await issuer.signToken({ health_data_consent_at: '' });

  const response = await getProbeWithToken(token);

  expect(response.status).toBe(403);
});

test('rejects a token signed without an algorithm', async () => {
  const response = await getProbeWithToken(createUnsignedToken());

  expect(response.status).toBe(401);
});

test('rejects a token signed with a shared secret', async () => {
  const response = await getProbeWithToken(await createHmacToken());

  expect(response.status).toBe(401);
});

test('answers a wrong audience with a bare 401', async () => {
  const token = await issuer.signToken({ aud: 'another-api' });

  const response = await getProbeWithToken(token);

  expect(response.body).toEqual({ statusCode: 401, message: 'Unauthorized' });
});

test('answers an expired token with a bare 401', async () => {
  const token = await issuer.signToken({ exp: pastSeconds(60) });

  const response = await getProbeWithToken(token);

  expect(response.body).toEqual({ statusCode: 401, message: 'Unauthorized' });
});

test('keeps the reason for a refusal out of the challenge header', async () => {
  const token = await issuer.signToken({ aud: 'another-api' });

  const response = await getProbeWithToken(token);

  expect(response.headers['www-authenticate']).toBe(
    'Bearer realm="api", error="invalid_token"',
  );
});

test('gives the token subject as the user id', async () => {
  const token = await issuer.signToken({ sub: 'user-a' });

  const response = await getProbeWithToken(token);

  expect(response.body).toEqual({ id: 'user-a' });
});

test("accepts a token signed after the issuer's key changes", async () => {
  const app = await createApp();
  const warmUp = await request(app.getHttpServer())
    .get('/api/probe')
    .auth(await issuer.signToken(), { type: 'bearer' });
  expect(warmUp.status).toBe(200);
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
