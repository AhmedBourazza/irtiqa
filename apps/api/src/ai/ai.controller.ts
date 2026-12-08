import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import type { Sql } from 'postgres';
import { answerQuestion, quotaDecision, QUOTAS, classifyQuestion } from '@irtiqa/ai';
import { isoWeek, evaluateAge } from '@irtiqa/core';
import { AssistantRequestSchema, type AssistantQuota } from '@irtiqa/contracts';
import { JwtGuard, type AuthedRequest } from '../auth/jwt.guard';
import { InternalGuard } from '../auth/internal.guard';
import { ProblemException } from '../common/problem';
import { SQL } from '../config';
import { AiService } from './ai.service';

/** Premium SIMULÉ (plan §10.1) jusqu'au branchement RevenueCat (Phase 9) : claim serveur `app_metadata.irtiqa_premium`. */
const isPremium = (req: AuthedRequest): boolean => req.user.premium === true;

@Controller('v1/internal')
@UseGuards(InternalGuard)
export class InternalController {
  constructor(@Inject(AiService) private readonly ai: AiService) {}

  /** E36 — job M14 hebdomadaire (Cloud Scheduler, OIDC). */
  @Post('m14/run')
  @HttpCode(200)
  run(@Body() body: { week?: string } | undefined) {
    const week = body?.week && /^\d{4}-W\d{2}$/.test(body.week) ? body.week : isoWeek(new Date());
    return this.ai.runM14(week);
  }

  /** E42 — notification budgétaire Pub/Sub (push) : `message.data` = JSON base64 { costAmount, budgetAmount }. */
  @Post('budget-alert')
  @HttpCode(200)
  budget(@Body() body: { message?: { data?: string } } | undefined) {
    let data: { costAmount?: number; budgetAmount?: number } = {};
    try {
      data = JSON.parse(Buffer.from(body?.message?.data ?? '', 'base64').toString('utf8'));
    } catch {
      throw new ProblemException(400, 'VALIDATION_FAILED', 'message.data must be base64 JSON');
    }
    return this.ai.budgetAlert(Number(data.costAmount), Number(data.budgetAmount));
  }
}

@Controller('v1/assistant')
@UseGuards(JwtGuard)
export class AssistantController {
  constructor(
    @Inject(AiService) private readonly ai: AiService,
    @Inject(SQL) private readonly sql: Sql,
  ) {}

  private async usage(userId: string, today: string) {
    const [u] = await this.sql<{ day_count: number; month_count: number; total: number }[]>`
      select coalesce(sum(assistant_count) filter (where day = ${today}::date), 0)::int as day_count,
             coalesce(sum(assistant_count) filter (where date_trunc('month', day) = date_trunc('month', ${today}::date)), 0)::int as month_count,
             coalesce(sum(assistant_count), 0)::int as total
        from public.ai_usage where user_id = ${userId}`;
    return u ?? { day_count: 0, month_count: 0, total: 0 };
  }

  /** E38 */
  @Get('quota')
  async quota(@Req() req: AuthedRequest): Promise<AssistantQuota> {
    const today = new Date().toISOString().slice(0, 10);
    const u = await this.usage(req.user.id, today);
    const premium = isPremium(req);
    return {
      premium,
      trialRemaining: premium ? 0 : Math.max(0, QUOTAS.trial - u.total),
      dayRemaining: premium ? Math.max(0, QUOTAS.daily - u.day_count) : 0,
      monthRemaining: premium ? Math.max(0, QUOTAS.monthly - u.month_count) : 0,
      enabled: await this.ai.switchEnabled('assistant'),
    };
  }

  /** E37 — réponse en flux SSE. Aucune question ni réponse n'est stockée côté serveur (M8-F7). */
  @Post('messages')
  async messages(@Req() req: AuthedRequest, @Body() body: unknown, @Res() reply: FastifyReply): Promise<void> {
    const parsed = AssistantRequestSchema.safeParse(body);
    if (!parsed.success) throw new ProblemException(400, 'VALIDATION_FAILED', 'question (2..1000) and locale required');
    const { question, locale } = parsed.data;
    if (!(await this.ai.switchEnabled('assistant'))) throw new ProblemException(503, 'AI_DISABLED', 'The assistant is temporarily disabled');

    const [profile] = await this.sql<{ birth_year: number; country_code: string | null }[]>`
      select birth_year, country_code from public.profiles where user_id = ${req.user.id}`;
    if (!profile || evaluateAge(profile.birth_year, profile.country_code, new Date()).kind !== 'allowed') {
      throw new ProblemException(403, 'AI_AGE_RESTRICTED', 'The assistant is not available below the consent age');
    }

    // Détresse : écran d'aide AVANT toute réponse, sans consommer de quota (M8-F6)
    const distress = classifyQuestion(question) === 'distress';
    if (!distress) {
      const today = new Date().toISOString().slice(0, 10);
      const u = await this.usage(req.user.id, today);
      const decision = quotaDecision({ premium: isPremium(req), trialUsed: u.total, dayCount: u.day_count, monthCount: u.month_count });
      if (!decision.allowed) throw new ProblemException(429, 'AI_QUOTA_EXCEEDED', decision.reason ?? 'quota');
      const [inc] = await this.sql<{ allowed: boolean }[]>`
        select allowed from public.ai_usage_increment(${req.user.id}, ${today}::date, ${isPremium(req) ? QUOTAS.daily : 1000}, ${isPremium(req) ? QUOTAS.monthly : 0})`;
      if (!inc?.allowed) throw new ProblemException(429, 'AI_QUOTA_EXCEEDED', 'daily');
      if (!isPremium(req)) await this.sql`update public.ai_usage set trial_used = true where user_id = ${req.user.id} and day = ${today}::date`;
    }

    const result = await answerQuestion(question, locale, {
      provider: this.ai.assistantProvider,
      retrieve: (q, l) => this.ai.retrieve(q, l),
      log: this.ai.log,
    }).catch(() => null);
    if (!result) throw new ProblemException(503, 'AI_DISABLED', 'The assistant is unavailable, try again later');

    // en-têtes posés par les hooks (ex. CORS local) conservés : writeHead contourne Fastify
    reply.raw.writeHead(200, { ...(reply.getHeaders() as Record<string, string>), 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' });
    const send = (event: string, data: unknown) => reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    send('meta', { kind: result.kind, classification: result.classification });
    if (result.kind === 'distress') {
      send('distress', { helpScreen: true });
    } else {
      send('answer', { text: result.answer });
      send('citations', result.kind === 'answer' ? result.citations : []);
      send('disclaimer', { text: result.disclaimer });
    }
    send('done', {});
    reply.raw.end();
  }
}
