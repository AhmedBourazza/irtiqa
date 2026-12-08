import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { PROBLEM_CONTENT_TYPE, type Problem, type ProblemCode } from '@irtiqa/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';

const TITLES: Record<ProblemCode, string> = {
  UNAUTHORIZED: 'Unauthorized',
  FORBIDDEN: 'Forbidden',
  NOT_FOUND: 'Not Found',
  VALIDATION_FAILED: 'Validation failed',
  RATE_LIMITED: 'Too Many Requests',
  INTERNAL: 'Internal Server Error',
  QURAN_UPSTREAM_UNAVAILABLE: 'Quran provider unavailable',
  AI_QUOTA_EXCEEDED: 'Assistant quota exceeded',
  AI_AGE_RESTRICTED: 'Assistant not available for this age',
  AI_DISABLED: 'Assistant temporarily disabled',
  PREMIUM_REQUIRED: 'Premium required',
};

export function problem(status: number, code: ProblemCode, detail?: string, instance?: string): Problem {
  return {
    type: `https://irtiqa.app/problems/${code.toLowerCase().replace(/_/g, '-')}`,
    title: TITLES[code],
    status,
    code,
    ...(detail ? { detail } : {}),
    ...(instance ? { instance } : {}),
  };
}

/** Exception métier portant un problème RFC 9457. */
export class ProblemException extends HttpException {
  constructor(status: number, code: ProblemCode, detail?: string) {
    super(problem(status, code, detail), status);
  }
}

function codeForStatus(status: number): ProblemCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 400 || status === 422) return 'VALIDATION_FAILED';
  if (status === 429) return 'RATE_LIMITED';
  return 'INTERNAL';
}

/** Toutes les erreurs sortent en `application/problem+json` ; jamais de corps de requête ni de pile dans la réponse. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const req = ctx.getRequest<FastifyRequest>();
    let body: Problem;
    if (exception instanceof ProblemException) {
      body = { ...(exception.getResponse() as Problem), instance: req.url };
    } else if (exception instanceof HttpException) {
      const status = exception.getStatus();
      body = problem(status, codeForStatus(status), undefined, req.url);
    } else {
      const status = (exception as { statusCode?: number })?.statusCode;
      if (status && status >= 400 && status < 500) {
        body = problem(status, codeForStatus(status), undefined, req.url);
      } else {
        this.logger.error(exception instanceof Error ? exception.message : 'Erreur inconnue');
        body = problem(HttpStatus.INTERNAL_SERVER_ERROR, 'INTERNAL', undefined, req.url);
      }
    }
    void reply.status(body.status).header('content-type', PROBLEM_CONTENT_TYPE).send(body);
  }
}
