import 'reflect-metadata';
import { Inject, Module, type DynamicModule, type OnApplicationShutdown } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import rateLimit from '@fastify/rate-limit';
import postgres from 'postgres';
import { PROBLEM_CONTENT_TYPE } from '@irtiqa/contracts';
import { AccountController } from './account/account.controller';
import { AccountService } from './account/account.service';
import { JwtGuard } from './auth/jwt.guard';
import { ProblemFilter, problem } from './common/problem';
import { API_CONFIG, SQL, type ApiConfig } from './config';
import { HealthController } from './health/health.controller';
import { AssistantController, InternalController } from './ai/ai.controller';
import { AiService, FsPackStore, LLM_PROVIDER, PACK_STORE, SupabasePackStore, makeProviders, type PackStore } from './ai/ai.service';
import { InternalGuard } from './auth/internal.guard';
import { HttpQuranProvider, QURAN_PROVIDER, QuranController, type QuranProvider } from './quran/quran';

export interface AppOverrides {
  quran?: QuranProvider;
  llm?: ReturnType<typeof makeProviders>;
  packStore?: PackStore;
}

@Module({})
class AppModule implements OnApplicationShutdown {
  constructor(@Inject(SQL) private readonly sql: postgres.Sql) {}

  async onApplicationShutdown(): Promise<void> {
    await this.sql.end({ timeout: 5 });
  }

  static forRoot(config: ApiConfig, overrides: AppOverrides = {}): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, AccountController, QuranController, InternalController, AssistantController],
      providers: [
        { provide: API_CONFIG, useValue: config },
        {
          provide: SQL,
          useFactory: () => postgres(config.databaseUrl, { max: 5, idle_timeout: 20, prepare: false }),
        },
        AccountService,
        JwtGuard,
        InternalGuard,
        AiService,
        { provide: QURAN_PROVIDER, useValue: overrides.quran ?? new HttpQuranProvider(config) },
        { provide: LLM_PROVIDER, useValue: overrides.llm ?? makeProviders(config) },
        {
          provide: PACK_STORE,
          useValue:
            overrides.packStore ??
            (config.supabaseUrl && config.supabaseServiceKey ? new SupabasePackStore(config.supabaseUrl, config.supabaseServiceKey) : new FsPackStore(config.packDir)),
        },
      ],
    };
  }
}

export async function createApp(config: ApiConfig, overrides: AppOverrides = {}): Promise<NestFastifyApplication> {
  // Journaux : aucun corps de requête, aucune IP complète (Spec §6)
  const adapter = new FastifyAdapter({ logger: false, trustProxy: true, bodyLimit: 64 * 1024 });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule.forRoot(config, overrides), adapter, {
    logger: ['error', 'warn'],
  });
  // CORS fermé : l'API ne sert que l'app mobile (Spec §6)
  await app.register(rateLimit, {
    max: config.rateLimitPerMinute,
    timeWindow: '1 minute',
    errorResponseBuilder: (req, ctx) => ({
      ...problem(429, 'RATE_LIMITED', `Retry in ${Math.ceil(ctx.ttl / 1000)}s`, req.url),
      statusCode: 429,
    }),
  });
  const fastify = app.getHttpAdapter().getInstance();
  // CORS fermé par défaut ; en local seulement, une liste explicite (CORS_ORIGINS) pour les parcours e2e web
  if (config.corsOrigins.length) {
    fastify.addHook('onRequest', async (req, reply) => {
      const origin = req.headers.origin;
      if (!origin || !config.corsOrigins.includes(origin)) return;
      reply.header('access-control-allow-origin', origin);
      reply.header('vary', 'origin');
      if (req.method === 'OPTIONS') {
        reply.header('access-control-allow-methods', 'GET,POST,OPTIONS');
        reply.header('access-control-allow-headers', 'authorization,content-type,accept');
        await reply.code(204).send();
      }
    });
  }
  fastify.addHook('onSend', async (_req, reply, payload) => {
    if (reply.statusCode === 429) reply.header('content-type', PROBLEM_CONTENT_TYPE);
    return payload;
  });
  app.useGlobalFilters(new ProblemFilter());
  app.enableShutdownHooks();
  await app.init();
  await fastify.ready();
  return app;
}
