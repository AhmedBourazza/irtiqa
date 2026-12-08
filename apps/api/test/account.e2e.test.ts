/**
 * Tests e2e API (Plan §3.5 « Endpoints ») : nécessitent une base avec les migrations appliquées
 * (local : `pnpm db:start` ; CI : `supabase start`). DATABASE_URL par défaut = base locale de test.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SignJWT } from 'jose';
import postgres from 'postgres';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AccountExportSchema, HealthSchema, ProblemSchema } from '@irtiqa/contracts';
import { createApp } from '../src/app';
import { loadConfig } from '../src/config';

const env = {
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:54329/postgres',
  SUPABASE_JWT_SECRET: process.env.SUPABASE_JWT_SECRET ?? 'test-secret-only-for-local-tests-0123456789',
  DELETION_HASH_PEPPER: 'pepper-de-test',
  GIT_SHA: 'abc1234',
  APP_ENV: 'test',
  RATE_LIMIT_PER_MINUTE: '1000',
};
const config = loadConfig(env as NodeJS.ProcessEnv);
const secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET);
const sql = postgres(env.DATABASE_URL, { max: 2 });

const token = (sub: string, opts: { exp?: string; aud?: string; key?: Uint8Array } = {}) =>
  new SignJWT({ role: 'authenticated', email: `${sub.slice(0, 8)}@api.test` })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setAudience(opts.aud ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.exp ?? '5m')
    .sign(opts.key ?? secret);

async function createUser(): Promise<string> {
  const id = randomUUID();
  await sql`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at,
              confirmation_token, recovery_token, email_change_token_new, email_change)
            values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated',
                    ${id.slice(0, 8) + '@api.test'}, '', now(), now(), '', '', '', '')`;
  await sql`insert into public.profiles (user_id, locale, birth_year, country_code) values (${id}, 'fr', 2000, 'FR')`;
  await sql`insert into public.consents (id, user_id, kind, policy_version, granted_at)
            values (${randomUUID()}, ${id}, 'sync_religious', '2026-12', now())`;
  await sql`insert into public.practice_profiles (user_id, level) values (${id}, 'intermediate')`;
  await sql`insert into public.app_settings (user_id, theme) values (${id}, 'dark')`;
  await sql`insert into public.prayer_settings (user_id, city_geoname_id, lat_rounded, lon_rounded) values (${id}, 2996944, 45.75, 4.85)`;
  return id;
}

let app: NestFastifyApplication;

beforeAll(async () => {
  app = await createApp(config);
});

afterAll(async () => {
  await app?.close();
  await sql.end();
});

describe('E44 GET /health', () => {
  it('200 avec le SHA du commit', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(HealthSchema.parse(res.body)).toEqual({ status: 'ok', sha: 'abc1234', version: '0.1.0', env: 'test' });
  });
});

describe('E31 GET /v1/account/export', () => {
  it('sans JWT → 401 problem+json', async () => {
    const res = await request(app.getHttpServer()).get('/v1/account/export').expect(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(ProblemSchema.parse(res.body)).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('JWT signé avec une autre clé → 401', async () => {
    const bad = await token(randomUUID(), { key: new TextEncoder().encode('une-autre-cle-de-signature-0123456789') });
    const res = await request(app.getHttpServer()).get('/v1/account/export').set('authorization', `Bearer ${bad}`).expect(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('JWT expiré → 401', async () => {
    const expired = await token(randomUUID(), { exp: '-1m' });
    await request(app.getHttpServer()).get('/v1/account/export').set('authorization', `Bearer ${expired}`).expect(401);
  });

  it('mauvaise audience → 401', async () => {
    const anon = await token(randomUUID(), { aud: 'anon' });
    await request(app.getHttpServer()).get('/v1/account/export').set('authorization', `Bearer ${anon}`).expect(401);
  });

  it('avec JWT → 200 JSON des données serveur de l\'utilisateur uniquement', async () => {
    const me = await createUser();
    const other = await createUser();
    const res = await request(app.getHttpServer())
      .get('/v1/account/export')
      .set('authorization', `Bearer ${await token(me)}`)
      .expect(200);
    const body = AccountExportSchema.parse(res.body);
    expect(body.user.id).toBe(me);
    expect(body.profiles).toHaveLength(1);
    expect(body.practice_profiles[0]).toMatchObject({ user_id: me, level: 'intermediate' });
    expect(body.consents).toHaveLength(1);
    expect(body.app_settings[0]).toMatchObject({ theme: 'dark' });
    expect(body.prayer_settings[0]).toMatchObject({ city_geoname_id: 2996944 });
    expect(JSON.stringify(body)).not.toContain(other);
  });
});

describe('E30 POST /v1/account/delete', () => {
  it('sans JWT → 401 problem+json', async () => {
    const res = await request(app.getHttpServer()).post('/v1/account/delete').expect(401);
    expect(res.headers['content-type']).toContain('application/problem+json');
  });

  it('→ 202, deletion_jobs avec identifiant haché, utilisateur absent de auth.users, cascade', async () => {
    const me = await createUser();
    const other = await createUser();
    const before = new Date(Date.now() - 1000);
    const res = await request(app.getHttpServer())
      .post('/v1/account/delete')
      .set('authorization', `Bearer ${await token(me)}`)
      .expect(202);
    expect(res.body.status).toBe('accepted');

    const [user] = await sql`select id from auth.users where id = ${me}`;
    expect(user).toBeUndefined();
    for (const t of ['profiles', 'practice_profiles', 'consents', 'app_settings', 'prayer_settings']) {
      const n = (await sql<{ n: number }[]>`select count(*)::int as n from ${sql('public.' + t)} where user_id = ${me}`)[0]!.n;
      expect(n, t).toBe(0);
    }
    const jobs = await sql`select user_id_hash, completed_at from public.deletion_jobs where requested_at >= ${before}`;
    const job = jobs.find((j) => j.user_id_hash === app.get(AccountServiceToken).hashUserId(me));
    expect(job).toBeDefined();
    expect(job!.user_id_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(job!.user_id_hash).not.toContain(me);
    expect(job!.completed_at).not.toBeNull();
    // Aucune trace de l'identifiant en clair
    const clear = (await sql<{ n: number }[]>`select count(*)::int as n from public.deletion_jobs where user_id_hash like ${'%' + me + '%'}`)[0]!.n;
    expect(clear).toBe(0);
    // L'autre utilisateur est intact
    const [still] = await sql`select id from auth.users where id = ${other}`;
    expect(still).toBeDefined();

    // Idempotent
    await request(app.getHttpServer()).post('/v1/account/delete').set('authorization', `Bearer ${await token(me)}`).expect(202);
    const count = (await sql<{ n: number }[]>`select count(*)::int as n from public.deletion_jobs where user_id_hash = ${job!.user_id_hash}`)[0]!.n;
    expect(count).toBe(1);
  });
});

describe('rate limiting', () => {
  it('429 problem+json au-delà de la limite', async () => {
    const limited = await createApp({ ...config, rateLimitPerMinute: 2 });
    try {
      await request(limited.getHttpServer()).get('/health').expect(200);
      await request(limited.getHttpServer()).get('/health').expect(200);
      const res = await request(limited.getHttpServer()).get('/health').expect(429);
      expect(res.headers['content-type']).toContain('application/problem+json');
      expect(res.body.code).toBe('RATE_LIMITED');
    } finally {
      await limited.close();
    }
  });
});

describe('erreurs', () => {
  it('route inconnue → 404 problem+json', async () => {
    const res = await request(app.getHttpServer()).get('/v1/nope').expect(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.code).toBe('NOT_FOUND');
  });
});

import { AccountService as AccountServiceToken } from '../src/account/account.service';
