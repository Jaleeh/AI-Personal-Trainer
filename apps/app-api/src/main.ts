import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { serveApiDocs } from './api-docs.js';
import { AppModule } from './app.module.js';
import type { Config } from './common/config/config.js';
import { toNestLogLevels } from './common/config/log-levels.js';
import { configureApp } from './configure-app.js';

const PORT = 8000;

// Start-up logs wait in a buffer until the configured level is known.
const app = await NestFactory.create(AppModule, { bufferLogs: true });
const config = app.get<ConfigService<Config, true>>(ConfigService);
app.useLogger(toNestLogLevels(config.get('logLevel')));
configureApp(app).enableShutdownHooks();

if (config.get('apiDocsEnabled')) {
  serveApiDocs(app);
}

await app.listen(PORT);
