import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { FastifyRequest } from 'fastify';
import { API_CONFIG, type ApiConfig } from '../config';
import { ProblemException } from '../common/problem';

/**
 * E36 / E42 / E43 — routes internes appelées par Cloud Scheduler ou Pub/Sub avec un jeton OIDC Google.
 * Vérifie signature (JWKS Google), audience (URL du service) et, si configuré, l'e-mail du compte de service.
 * En local / CI : secret HS256 de test (`INTERNAL_JWT_SECRET`). Sans configuration → toujours 401.
 */
@Injectable()
export class InternalGuard implements CanActivate {
  private readonly key: Parameters<typeof jwtVerify>[1] | null;

  constructor(@Inject(API_CONFIG) private readonly config: ApiConfig) {
    this.key = config.internalJwksUrl
      ? createRemoteJWKSet(new URL(config.internalJwksUrl))
      : config.internalJwtSecret
        ? new TextEncoder().encode(config.internalJwtSecret)
        : null;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const header = req.headers.authorization;
    if (!this.key || !header?.startsWith('Bearer ')) throw new ProblemException(401, 'UNAUTHORIZED', 'OIDC token required');
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(header.slice(7), this.key as Uint8Array, {
        ...(this.config.internalAudience ? { audience: this.config.internalAudience } : {}),
      }));
    } catch {
      throw new ProblemException(401, 'UNAUTHORIZED', 'Invalid OIDC token');
    }
    if (this.config.internalAllowedEmails.length > 0) {
      const email = typeof payload.email === 'string' ? payload.email : '';
      if (!this.config.internalAllowedEmails.includes(email)) throw new ProblemException(403, 'FORBIDDEN', 'Caller not allowed');
    }
    return true;
  }
}
