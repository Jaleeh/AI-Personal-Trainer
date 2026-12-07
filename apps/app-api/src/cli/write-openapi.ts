import { readFile, writeFile } from 'node:fs/promises';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { featureModules } from '../feature-modules.js';
import { configureApp } from '../configure-app.js';

const OPENAPI_PATH = new URL('../../openapi.json', import.meta.url);

// Config is registered unvalidated so providers can be declared; preview mode never reads it.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
    ...featureModules,
  ],
})
class OpenApiModule {}

// Preview mode builds the route graph without creating providers, so no
// database or identity provider is contacted.
async function createOpenApiJson(): Promise<string> {
  const app = await NestFactory.create(OpenApiModule, {
    preview: true,
    logger: false,
  });
  const document = SwaggerModule.createDocument(
    configureApp(app),
    new DocumentBuilder().setTitle('Trainer app API').setVersion('1').build(),
  );
  await app.close();

  return `${JSON.stringify(document, null, 2)}\n`;
}

async function writeOpenApi(): Promise<void> {
  await writeFile(OPENAPI_PATH, await createOpenApiJson());
}

async function checkOpenApi(): Promise<void> {
  const committed = await readFile(OPENAPI_PATH, 'utf8');

  if (committed !== (await createOpenApiJson())) {
    throw new Error('openapi.json is out of date. Run `pnpm openapi:write`.');
  }
}

const commands = { write: writeOpenApi, check: checkOpenApi };
const commandName = process.argv[2] ?? '';

if (!Object.hasOwn(commands, commandName)) {
  throw new Error('Usage: write-openapi <write|check>');
}

await commands[commandName as keyof typeof commands]();
