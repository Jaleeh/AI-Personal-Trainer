import { Controller, Get, type INestApplication } from '@nestjs/common';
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
import { startIssuer, type TestIssuer } from './support/tokens.js';

@Controller('probe')
class ProbeController {
  @Get()
  getUser(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}

const CHALLENGE = 'Bearer realm="api", error="invalid_token"';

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

async function withApp<T>(
  use: (app: INestApplication) => Promise<T>,
): Promise<T> {
  const app = await createApp();

  try {
    return await use(app);
  } finally {
    await app.close();
  }
}

function requestProbe(app: INestApplication, token?: string) {
  const probe = request(app.getHttpServer()).get('/api/v1/probe');

  return token ? probe.auth(token, { type: 'bearer' }) : probe;
}

function getProbe(token?: string) {
  return withApp((app) => requestProbe(app, token));
}

function createHmacToken(): Promise<string> {
  const secret = new TextEncoder().encode(
    'a-shared-secret-of-at-least-32-bytes!',
  );

  return new SignJWT(issuer.createClaims())
    .setProtectedHeader({ alg: 'HS256' })
    .sign(secret);
}

function createUnsignedToken(): string {
  return new UnsecuredJWT(issuer.createClaims()).encode();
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

test('refuses a token for another audience without saying why', async () => {
  const token = await issuer.signToken({ aud: 'another-api' });

  const response = await getProbe(token);

  expect(response.status).toBe(401);
  expect(response.body).toEqual({ statusCode: 401, message: 'Unauthorized' });
  expect(response.headers['www-authenticate']).toBe(CHALLENGE);
});

test('refuses an expired token without saying why', async () => {
  const token = await issuer.signToken({ exp: pastSeconds(60) });

  const response = await getProbe(token);

  expect(response.status).toBe(401);
  expect(response.body).toEqual({ statusCode: 401, message: 'Unauthorized' });
  expect(response.headers['www-authenticate']).toBe(CHALLENGE);
});

test('rejects a token without a subject', async () => {
  const token = await issuer.signToken({ sub: undefined });

  const response = await getProbe(token);

  expect(response.status).toBe(401);
});

test('rejects a token without health data consent', async () => {
  const token = await issuer.signToken({ health_data_consent_at: undefined });

  const response = await getProbe(token);

  expect(response.status).toBe(403);
});

test('rejects a token with an empty health data consent', async () => {
  const token = await issuer.signToken({ health_data_consent_at: '' });

  const response = await getProbe(token);

  expect(response.status).toBe(403);
});

test('rejects a token signed without an algorithm', async () => {
  const response = await getProbe(createUnsignedToken());

  expect(response.status).toBe(401);
});

test('rejects a token signed with a shared secret', async () => {
  const response = await getProbe(await createHmacToken());

  expect(response.status).toBe(401);
});

test('gives the token subject as the user id', async () => {
  const token = await issuer.signToken({ sub: 'user-b' });

  const response = await getProbe(token);

  expect(response.body).toEqual({ id: 'user-b' });
});

test("accepts a token signed after the issuer's key changes", async () => {
  const response = await withApp(async (app) => {
    const warmUp = await requestProbe(app, await issuer.signToken());
    expect(warmUp.status).toBe(200);
    await issuer.rotateKey();

    return requestProbe(app, await issuer.signToken());
  });

  expect(response.status).toBe(200);
});

test('serves health checks without a token', async () => {
  const response = await withApp((app) =>
    request(app.getHttpServer()).get('/health/live'),
  );

  expect(response.status).toBe(200);
});
