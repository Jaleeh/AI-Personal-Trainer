import { AuthenticationModule } from '@nestjs/authentication';
import { Module, type DynamicModule } from '@nestjs/common';
import { JWKS_COOLDOWN, type AuthModuleOptions } from './auth.constants.js';
import { TokenProvider } from './token.provider.js';

@Module({})
export class AuthModule {
  /** Requires a valid token on every route that is not marked `@Public()`. */
  static forRoot({ jwksCooldown }: AuthModuleOptions = {}): DynamicModule {
    return {
      module: AuthModule,
      imports: [AuthenticationModule.forRoot()],
      providers: [
        { provide: JWKS_COOLDOWN, useValue: jwksCooldown },
        TokenProvider,
      ],
    };
  }
}
