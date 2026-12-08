import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { FastifyRequest } from 'fastify';
import { API_CONFIG, type ApiConfig } from '../config';
import { ProblemException } from '../common/problem';

export interface AuthUser {
  id: string;
  email: string | null;
  /** Premium SIMULÉ (claim serveur app_metadata.irtiqa_premium) jusqu'à RevenueCat (Phase 9). */
  premium: boolean;
}

export type AuthedRequest = FastifyRequest & { user: AuthUser };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Vérifie le JWT Supabase (`Authorization: Bearer …`) : signature, expiration, audience `authenticated`. */
@Injectable()
export class JwtGuard implements CanActivate {
  private readonly verifyKey: Parameters<typeof jwtVerify>[1];

  constructor(@Inject(API_CONFIG) private readonly config: ApiConfig) {
    this.verifyKey = config.jwksUrl
      ? createRemoteJWKSet(new URL(config.jwksUrl))
      : new TextEncoder().encode(config.jwtSecret);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new ProblemException(401, 'UNAUTHORIZED', 'Missing bearer token');
    }
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(header.slice(7), this.verifyKey as Uint8Array, {
        audience: 'authenticated',
        ...(this.config.jwtIssuer ? { issuer: this.config.jwtIssuer } : {}),
      }));
    } catch {
      throw new ProblemException(401, 'UNAUTHORIZED', 'Invalid or expired token');
    }
    if (typeof payload.sub !== 'string' || !UUID_RE.test(payload.sub)) {
      throw new ProblemException(401, 'UNAUTHORIZED', 'Invalid subject');
    }
    const appMeta = (payload as { app_metadata?: { irtiqa_premium?: unknown } }).app_metadata;
    req.user = { id: payload.sub, email: typeof payload.email === 'string' ? payload.email : null, premium: appMeta?.irtiqa_premium === true };
    return true;
  }
}
