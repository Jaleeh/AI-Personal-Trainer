import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '@nestjs/authentication';
import { DATABASE_HEALTH, type DatabaseHealth } from './database-health.js';

@Public()
@ApiTags('health')
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(
    @Inject(DATABASE_HEALTH) private readonly databaseHealth: DatabaseHealth,
  ) {}

  @Get('live')
  @ApiOperation({ summary: 'Reports that the process is running' })
  @ApiOkResponse({ description: 'The process is running' })
  getLiveness(): void {}

  @Get('ready')
  @ApiOperation({
    summary: 'Reports whether required dependencies are reachable',
  })
  @ApiOkResponse({ description: 'Every required dependency is reachable' })
  @ApiServiceUnavailableResponse({
    description: 'A required dependency cannot be reached',
  })
  async getReadiness(): Promise<void> {
    if (!(await this.databaseHealth.isReachable())) {
      throw new ServiceUnavailableException('Database is not reachable');
    }
  }
}
