import type { Duration } from '@nestjs/authentication';

export const JWKS_COOLDOWN = Symbol('JWKS_COOLDOWN');

export type AuthModuleOptions = {
  /** Minimum gap between key set refetches triggered by an unknown key ID. */
  jwksCooldown?: Duration;
};
