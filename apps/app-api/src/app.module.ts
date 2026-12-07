import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { parseConfig } from './common/config/config.js';
import { featureModules } from './feature-modules.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: parseConfig }),
    ...featureModules,
  ],
})
export class AppModule {}
