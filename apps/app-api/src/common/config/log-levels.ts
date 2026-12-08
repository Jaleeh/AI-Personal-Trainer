import type { LogLevel } from '@nestjs/common';
import type { Config } from './config.js';

const NEST_LOG_LEVELS: Record<Config['logLevel'], LogLevel[]> = {
  DEBUG: ['fatal', 'error', 'warn', 'log', 'debug'],
  INFO: ['fatal', 'error', 'warn', 'log'],
  WARN: ['fatal', 'error', 'warn'],
  ERROR: ['fatal', 'error'],
};

/** Gives the Nest log levels that a `LOG_LEVEL` setting turns on. */
export function toNestLogLevels(level: Config['logLevel']): LogLevel[] {
  return NEST_LOG_LEVELS[level];
}
