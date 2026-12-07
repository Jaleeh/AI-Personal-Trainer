import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';

const PORT = 8000;

const app = await NestFactory.create(AppModule);
configureApp(app).enableShutdownHooks();

await app.listen(PORT);
