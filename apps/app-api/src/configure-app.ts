import type { INestApplication } from '@nestjs/common';

const GLOBAL_PREFIX = 'api';
const UNPREFIXED_ROUTES = ['health/live', 'health/ready'];

/** Applies the settings every entry point shares, including the OpenAPI generator. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix(GLOBAL_PREFIX, { exclude: UNPREFIXED_ROUTES });

  return app;
}
