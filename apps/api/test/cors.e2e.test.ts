/** CORS : fermé par défaut (Spec §6) ; liste explicite uniquement en environnement « local » (parcours e2e web). */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app';
import { loadConfig } from '../src/config';

const base = {
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:54329/postgres',
  SUPABASE_JWT_SECRET: 'test-secret-only-for-local-tests-0123456789',
  DELETION_HASH_PEPPER: 'pepper-de-test',
};
const apps: NestFastifyApplication[] = [];
const make = async (env: Record<string, string>) => {
  const app = await createApp(loadConfig({ ...base, ...env } as unknown as NodeJS.ProcessEnv));
  apps.push(app);
  return app;
};
afterAll(async () => {
  for (const a of apps) await a.close();
});

describe('CORS', () => {
  it('fermé par défaut : aucun en-tête access-control', async () => {
    const app = await make({ APP_ENV: 'local' });
    const r = await request(app.getHttpServer()).get('/health').set('origin', 'http://localhost:8081');
    expect(r.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('local + CORS_ORIGINS : origine listée autorisée, preflight 204, autre origine refusée', async () => {
    const app = await make({ APP_ENV: 'local', CORS_ORIGINS: 'http://localhost:8081' });
    const ok = await request(app.getHttpServer()).get('/health').set('origin', 'http://localhost:8081');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:8081');
    const pre = await request(app.getHttpServer()).options('/v1/assistant/messages').set('origin', 'http://localhost:8081');
    expect(pre.status).toBe(204);
    expect(pre.headers['access-control-allow-headers']).toContain('authorization');
    const evil = await request(app.getHttpServer()).get('/health').set('origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('staging / prod : CORS_ORIGINS ignoré', async () => {
    const cfg = loadConfig({ ...base, APP_ENV: 'staging', CORS_ORIGINS: 'http://localhost:8081' } as unknown as NodeJS.ProcessEnv);
    expect(cfg.corsOrigins).toEqual([]);
  });
});
