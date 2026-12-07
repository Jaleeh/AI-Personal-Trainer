import type { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from './prisma.service.js';

/** Runs `work` in one transaction whose row-level security policies see `userId`. */
export function withUser<T>(
  prisma: PrismaService,
  {
    userId,
    work,
  }: { userId: string; work: (tx: Prisma.TransactionClient) => Promise<T> },
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.current_user_id', ${userId}, true)`;

    return work(tx);
  });
}
