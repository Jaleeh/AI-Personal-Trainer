import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';

const DOCS_PATH = 'api/docs';

/** Builds the OpenAPI document from the routes of an app that `configureApp` has set up. */
export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const info = new DocumentBuilder()
    .setTitle('Trainer app API')
    .setVersion('1')
    .build();

  return SwaggerModule.createDocument(app, info);
}

/** Serves Swagger UI at `/api/docs` and the document at `/api/docs-json`, without a token. */
export function serveApiDocs(app: INestApplication): void {
  SwaggerModule.setup(DOCS_PATH, app, createOpenApiDocument(app));
}
