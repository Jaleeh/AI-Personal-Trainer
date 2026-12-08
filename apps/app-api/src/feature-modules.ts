import { HealthModule } from './common/health/health.module.js';

/** Modules that expose routes. The OpenAPI generator loads these without the config. */
export const featureModules = [HealthModule];
