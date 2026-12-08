import {
  AuthenticationError,
  AuthenticationRegistry,
  JwksClient,
  JwtBearerProvider,
  type AuthenticationResult,
  type Duration,
  type JwtClaims,
} from '@nestjs/authentication';
import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Config } from '../config/config.js';
import { JWKS_COOLDOWN } from './auth.constants.js';
import type { AuthUser } from './current-user.decorator.js';

const CONSENT_CLAIM = 'health_data_consent_at';
const INVALID_TOKEN_CHALLENGE = 'Bearer realm="api", error="invalid_token"';

/** Verifies bearer tokens against the issuer's key set and requires health data consent. */
@Injectable()
export class TokenProvider extends JwtBearerProvider<AuthUser> {
  private readonly logger = new Logger(TokenProvider.name);

  constructor(
    config: ConfigService<Config, true>,
    registry: AuthenticationRegistry,
    @Inject(JWKS_COOLDOWN) cooldown: Duration | undefined,
  ) {
    super({
      jwks: new JwksClient(config.get('oidcJwksUrl'), { cooldown }),
      issuer: config.get('oidcIssuerUrl'),
      audience: config.get('oidcAudience'),
      algorithms: ['RS256'],
    });
    registry.registerProvider(this);
  }

  /** Answers a refused token with a bare 401 and logs the reason, which would tell a caller which check failed. */
  override async authenticate(
    context: ExecutionContext,
  ): Promise<AuthenticationResult<AuthUser, JwtClaims> | null> {
    try {
      return await super.authenticate(context);
    } catch (error) {
      if (error instanceof AuthenticationError) {
        this.logger.debug(`Refused a token: ${error.message}`);
        throw new AuthenticationError(undefined, {
          challenge: INVALID_TOKEN_CHALLENGE,
        });
      }

      throw error;
    }
  }

  /** Returning null rejects the token, as the library requires for a token without a subject. */
  protected validate(claims: JwtClaims): AuthUser | null {
    if (!claims.sub) {
      return null;
    }

    if (!hasConsent(claims)) {
      throw new ForbiddenException('Health data consent is required');
    }

    return { id: claims.sub };
  }
}

function hasConsent(claims: JwtClaims): boolean {
  const consent = claims[CONSENT_CLAIM];

  return typeof consent === 'string' && consent !== '';
}
