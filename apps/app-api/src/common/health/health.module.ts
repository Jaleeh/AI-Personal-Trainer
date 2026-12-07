import { Module } from '@nestjs/common';
import { DATABASE_HEALTH } from './database-health.js';
import { HealthController } from './health.controller.js';

// Reports unreachable until a real database check replaces it.
const unreachableDatabase = { isReachable: async () => false };

@Module({
  controllers: [HealthController],
  providers: [{ provide: DATABASE_HEALTH, useValue: unreachableDatabase }],
})
export class HealthModule {}
