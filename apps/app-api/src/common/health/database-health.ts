export const DATABASE_HEALTH = Symbol('DatabaseHealth');

export type DatabaseHealth = { isReachable(): Promise<boolean> };
