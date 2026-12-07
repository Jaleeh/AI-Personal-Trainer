import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import type { DatabaseHealth } from '../health/database-health.js';

export type PrismaServiceOptions = {
  databaseUrl: string;
  maxConnections?: number;
};

@Injectable()
export class PrismaService
  extends PrismaClient
  implements DatabaseHealth, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor({ databaseUrl, maxConnections }: PrismaServiceOptions) {
    super({
      adapter: new PrismaPg({
        connectionString: databaseUrl,
        max: maxConnections,
      }),
    });
  }

  async isReachable(): Promise<boolean> {
    try {
      await this.$queryRaw`select 1`;

      return true;
    } catch (error) {
      this.logger.warn(
        `Database check failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );

      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
