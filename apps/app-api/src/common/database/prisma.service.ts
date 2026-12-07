import { Injectable, type OnModuleDestroy } from '@nestjs/common';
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
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
