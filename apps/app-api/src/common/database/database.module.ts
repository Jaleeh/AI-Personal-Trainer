import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Config } from '../config/config.js';
import { DATABASE_HEALTH } from '../health/database-health.js';
import { PrismaService } from './prisma.service.js';

@Module({
  providers: [
    {
      provide: PrismaService,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Config, true>) =>
        new PrismaService({ databaseUrl: config.get('databaseUrl') }),
    },
    { provide: DATABASE_HEALTH, useExisting: PrismaService },
  ],
  exports: [PrismaService, DATABASE_HEALTH],
})
export class DatabaseModule {}
