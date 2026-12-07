import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './common/auth/auth.module.js';
import { parseConfig } from './common/config/config.js';
import { featureModules } from './feature-modules.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: parseConfig }),
    AuthModule.forRoot(),
    ...featureModules,
  ],
})
export class AppModule {}
