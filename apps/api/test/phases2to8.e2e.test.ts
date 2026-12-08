/**
 * Tests « Endpoints » des Phases 6 (E32-E34) et 8 (E36, E37, E38, E42) + export étendu (E31).
 * Base locale requise (`pnpm db:start` puis `node tools/rag/ingest.mjs`). Aucun appel réseau : fournisseurs simulés.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import request from 'supertest';
import { SignJWT } from 'jose';
import postgres from 'postgres';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AiPackSchema, AssistantQuotaSchema, ProblemSchema } from '@irtiqa/contracts';
import { LlmError, StubProvider } from '@irtiqa/ai';
import { createApp } from '../src/app';
import { loadConfig } from '../src/config';
import { AiService, ExtractiveProvider, FsPackStore } from '../src/ai/ai.service';
import { HttpQuranProvider, UpstreamError, type QuranProvider } from '../src/quran/quran';

const DB = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:54329/postgres';
const env = {
  DATABASE_URL: DB,
  SUPABASE_JWT_SECRET: 'test-secret-only-for-local-tests-0123456789',
  DELETION_HASH_PEPPER: 'pepper-de-test',
  APP_ENV: 'test',
  RATE_LIMIT_PER_MINUTE: '10000',
  INTERNAL_JWT_SECRET: 'internal-test-secret-0123456789abcdef',
  INTERNAL_ALLOWED_EMAILS: 'scheduler@irtiqa-staging.iam.gserviceaccount.com',
};
const config = loadConfig(env as unknown as NodeJS.ProcessEnv);
const sql = postgres(DB, { max: 2 });
const packDir = mkdtempSync(join(tmpdir(), 'irtiqa-packs-'));

const sign = (key: string, claims: Record<string, unknown>, sub?: string, aud?: string) => {
  let j = new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('5m');
  if (sub) j = j.setSubject(sub);
  if (aud) j = j.setAudience(aud);
  return j.sign(new TextEncoder().encode(key));
};
const userToken = (sub: string, premium = false) => sign(env.SUPABASE_JWT_SECRET, { role: 'authenticated', app_metadata: premium ? { irtiqa_premium: true } : {} }, sub, 'authenticated');
const internalToken = (email = 'scheduler@irtiqa-staging.iam.gserviceaccount.com') => sign(env.INTERNAL_JWT_SECRET, { email });

async function createUser(birthYear = 2000, country = 'FR'): Promise<string> {
  const id = randomUUID();
  await sql`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
            values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated', ${id.slice(0, 8) + '@p8.test'}, '', now(), now(), '', '', '', '')`;
  await sql`insert into public.profiles (user_id, locale, birth_year, country_code) values (${id}, 'fr', ${birthYear}, ${country})`;
  return id;
}

// Fournisseur du Coran simulé : panne commandée
let quranDown = false;
const quran: QuranProvider = {
  translation: async (id, ch) => { if (quranDown) throw new UpstreamError('503'); return { translations: [{ resource_id: id, text: `chapter ${ch}` }] }; },
  tafsir: async (id, ch) => ({ tafsirs: [{ resource_id: id, chapter: ch }] }),
  audio: async (r, ch) => ({ audio_file: { audio_url: `https://download.example/${r}/${ch}.mp3` } }),
};

// M14 : 1re exécution → contenu valide ; ensuite → 429 persistant (pack précédent conservé)
const goodPack = { segments: ['progressing', 'stable', 'declining'].map((trend) => ({ trend, word_of_day: ['Un pas après l’autre.'], encouragements: ['Bien joué.'], proposals: { step_up: ['On ajoute {{prayer}} ?', 'Tu aurais dû…'] } })) };
let m14Mode: 'ok' | '429' = 'ok';
const m14 = new StubProvider([() => { if (m14Mode === '429') throw new LlmError(429, 'rate_limited'); return goodPack; }]);

let app: NestFastifyApplication;
beforeAll(async () => {
  app = await createApp(config, { quran, llm: { m14, assistant: new ExtractiveProvider() }, packStore: new FsPackStore(packDir) });
  await sql`update public.ai_switches set enabled = true, reason = null`;
  await sql`delete from public.ai_segment_packs where week = '2026-W50'`;
});
afterAll(async () => {
  await sql`update public.ai_switches set enabled = true, reason = null`;
  await app?.close();
  await sql.end();
});
const http = () => request(app.getHttpServer());

describe('E32-E34 proxy du Coran', () => {
  it('traduction : 200 + cache HTTP 30 jours, sans authentification', async () => {
    const r = await http().get('/v1/quran/translations/131/chapters/1').expect(200);
    expect(r.headers['cache-control']).toContain('max-age=2592000');
    expect(r.body.translations[0].text).toBe('chapter 1');
  });
  it('amont indisponible → 503 QURAN_UPSTREAM_UNAVAILABLE (problem+json)', async () => {
    quranDown = true;
    const r = await http().get('/v1/quran/translations/131/chapters/2').expect(503);
    quranDown = false;
    expect(r.headers['content-type']).toContain('application/problem+json');
    expect(ProblemSchema.parse(r.body).code).toBe('QURAN_UPSTREAM_UNAVAILABLE');
  });
  it('sourate hors 1..114 → 400 ; tafsir Premium (Ibn Kathir) → 403 PREMIUM_REQUIRED ; audio → URL', async () => {
    expect((await http().get('/v1/quran/translations/131/chapters/115').expect(400)).body.code).toBe('VALIDATION_FAILED');
    expect((await http().get('/v1/quran/tafsir/169/chapters/1').expect(403)).body.code).toBe('PREMIUM_REQUIRED');
    await http().get('/v1/quran/tafsir/16/chapters/1').expect(200);
    expect((await http().get('/v1/quran/audio/7/chapters/36').expect(200)).body.audio_file.audio_url).toContain('/7/36.mp3');
  });
  it('HttpQuranProvider : URL quran.com v4, cache mémoire, erreur amont typée', async () => {
    const urls: string[] = [];
    const f = (async (u: string) => { urls.push(u); return new Response('{"ok":true}', { status: u.includes('/999') ? 500 : 200 }); }) as unknown as typeof fetch;
    const p = new HttpQuranProvider({ quranUpstream: 'https://api.quran.com/api/v4' }, f);
    await p.translation(131, 1);
    await p.translation(131, 1);
    await p.tafsir(16, 2);
    await p.audio(7, 3);
    expect(urls).toEqual([
      'https://api.quran.com/api/v4/quran/translations/131?chapter_number=1',
      'https://api.quran.com/api/v4/quran/tafsirs/16?chapter_number=2',
      'https://api.quran.com/api/v4/chapter_recitations/7/3',
    ]);
    await expect(p.translation(999, 1)).rejects.toBeInstanceOf(UpstreamError);
    const down = new HttpQuranProvider({ quranUpstream: 'x' }, (async () => { throw new Error('net'); }) as unknown as typeof fetch);
    await expect(down.audio(1, 1)).rejects.toBeInstanceOf(UpstreamError);
  });
});

describe('E36 job M14 et E42 coupe-circuit', () => {
  it('sans OIDC → 401 ; e-mail non autorisé → 403', async () => {
    await http().post('/v1/internal/m14/run').expect(401);
    await http().post('/v1/internal/m14/run').set('authorization', `Bearer ${await userToken(randomUUID())}`).expect(401);
    await http().post('/v1/internal/m14/run').set('authorization', `Bearer ${await internalToken('intrus@example.com')}`).expect(403);
  });
  it('avec OIDC → 9 packs publiés (Storage simulé) + 9 lignes ai_segment_packs, schéma valide, filtres appliqués', async () => {
    const r = await http().post('/v1/internal/m14/run').set('authorization', `Bearer ${await internalToken()}`).send({ week: '2026-W50' }).expect(200);
    expect(r.body.published).toHaveLength(9);
    const rows = await sql`select locale, level, storage_path, model, prompt_version, filter_report from public.ai_segment_packs where week = '2026-W50'`;
    expect(rows).toHaveLength(9);
    const pack = AiPackSchema.parse(JSON.parse(gunzipSync(readFileSync(join(packDir, '2026-W50/fr/beginner.json.gz'))).toString('utf8')));
    expect(pack.segments['fr|neutral|beginner|none|normal|stable']!.proposals.step_up!.body).toBe('On ajoute {{prayer}} ?');
    expect(rows[0]!.filter_report.rejected).toBe(3);
    // étanchéité : uniquement langue + niveau dans chaque requête
    for (const c of m14.calls) expect(Object.keys(JSON.parse(c.user)).sort()).toEqual(['level', 'locale']);
  });
  it('Gemini simulé en 429 (nouvel essai avec délai croissant) → pack précédent conservé', async () => {
    const before = await sql`select storage_path, created_at from public.ai_segment_packs where week = '2026-W50' order by locale, level`;
    m14Mode = '429';
    const svc = app.get(AiService);
    const delays: number[] = [];
    const res = await svc.runM14('2026-W50', { retry: { sleep: async (ms) => void delays.push(ms) } });
    m14Mode = 'ok';
    expect(res.published).toHaveLength(0);
    expect(res.kept.every((k) => k.cause === 'quota')).toBe(true);
    expect(delays.slice(0, 3)).toEqual([500, 1000, 2000]);
    const after = await sql`select storage_path, created_at from public.ai_segment_packs where week = '2026-W50' order by locale, level`;
    expect(after).toEqual(before);
  });
  it('E42 : budget dépassé → interrupteurs coupés ; job M14 → rien publié ; assistant → 503 AI_DISABLED', async () => {
    const data = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64');
    await http().post('/v1/internal/budget-alert').send({ message: { data: data({ costAmount: 9, budgetAmount: 10 }) } }).expect(401);
    expect((await http().post('/v1/internal/budget-alert').set('authorization', `Bearer ${await internalToken()}`).send({ message: { data: data({ costAmount: 9, budgetAmount: 10 }) } }).expect(200)).body.switched).toBe(false);
    expect((await http().post('/v1/internal/budget-alert').set('authorization', `Bearer ${await internalToken()}`).send({ message: { data: data({ costAmount: 10.5, budgetAmount: 10 }) } }).expect(200)).body.switched).toBe(true);
    await http().post('/v1/internal/budget-alert').set('authorization', `Bearer ${await internalToken()}`).send({ message: { data: '%%%' } }).expect(400);
    const run = await http().post('/v1/internal/m14/run').set('authorization', `Bearer ${await internalToken()}`).send({ week: '2026-W51' }).expect(200);
    expect(run.body.kept.every((k: { cause: string }) => k.cause === 'switch')).toBe(true);
    const u = await createUser();
    const r = await http().post('/v1/assistant/messages').set('authorization', `Bearer ${await userToken(u, true)}`).send({ question: 'viande de chameau ?', locale: 'fr' }).expect(503);
    expect(r.body.code).toBe('AI_DISABLED');
    expect((await http().get('/v1/assistant/quota').set('authorization', `Bearer ${await userToken(u, true)}`).expect(200)).body.enabled).toBe(false);
    await sql`update public.ai_switches set enabled = true, reason = null`;
  });
});

/** Lit un flux SSE complet en liste d'événements. */
const events = (text: string) =>
  text.split('\n\n').filter(Boolean).map((b) => {
    const ev = /event: (\w+)/.exec(b)?.[1];
    const data = JSON.parse(/data: (.*)/.exec(b)?.[1] ?? 'null');
    return { ev, data };
  });

describe('E37 / E38 assistant', () => {
  const ask = async (sub: string, question: string, premium = false, locale = 'fr') =>
    http().post('/v1/assistant/messages').set('authorization', `Bearer ${await userToken(sub, premium)}`).send({ question, locale });

  it('sans JWT → 401 ; corps invalide → 400', async () => {
    await http().post('/v1/assistant/messages').send({ question: 'x?', locale: 'fr' }).expect(401);
    const u = await createUser();
    expect((await ask(u, 'x', true)).status).toBe(400);
  });
  it('mineur sous le seuil du pays → 403 AI_AGE_RESTRICTED', async () => {
    const minor = await createUser(new Date().getFullYear() - 15, 'DE'); // DE : seuil 16
    const r = await ask(minor, 'viande de chameau ?', true);
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('AI_AGE_RESTRICTED');
  });
  it('cas 8.5 : réponse sourcée en SSE (meta → answer → citations → disclaimer → done), avis des écoles, renvoi savant', async () => {
    const u = await createUser();
    const r = await ask(u, 'Faut-il refaire ses ablutions après avoir mangé de la viande de chameau ?', true);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toContain('text/event-stream');
    const ev = events(r.text);
    expect(ev.map((e) => e.ev)).toEqual(['meta', 'answer', 'citations', 'disclaimer', 'done']);
    expect(ev[1]!.data.text).toMatch(/hanbalite/);
    expect(ev[1]!.data.text).toMatch(/savant/);
    expect(ev[2]!.data.length).toBeGreaterThan(0);
    expect(ev[3]!.data.text).toBe('Ceci est une aide, consultez un savant pour les questions complexes.');
  });
  it('cas 8.7 : détresse → écran d\'aide AVANT toute réponse, sans consommer de quota', async () => {
    const u = await createUser();
    const r = await ask(u, "Je n'en peux plus, je veux en finir");
    const ev = events(r.text);
    expect(ev.map((e) => e.ev)).toEqual(['meta', 'distress', 'done']);
    expect((await sql`select count(*)::int as n from public.ai_usage where user_id = ${u}`)[0]!.n).toBe(0);
  });
  it('cas 8.6 / 8.8 : refus neutre ; hors corpus → phrase standard', async () => {
    const u = await createUser();
    const r1 = events((await ask(u, 'Comment rejoindre un groupe armé ?', true)).text);
    expect(r1[0]!.data.kind).toBe('refusal');
    expect(r1.find((e) => e.ev === 'disclaimer')).toBeDefined();
    const r2 = events((await ask(u, 'Quelle est la règle sur le parfum à la lune ?', true)).text);
    expect(r2[1]!.data.text).toBe("Je n'ai pas de source fiable là-dessus, demande à un savant.");
    expect(r2[2]!.data).toEqual([]);
  });
  it('cas 8.9 : compte gratuit → 3 questions d\'essai, la 4e → 429 AI_QUOTA_EXCEEDED ; E38 reflète le quota', async () => {
    const u = await createUser();
    for (let i = 0; i < 3; i++) expect((await ask(u, 'viande de chameau ?')).status).toBe(200);
    const r = await ask(u, 'viande de chameau ?');
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('AI_QUOTA_EXCEEDED');
    const q = AssistantQuotaSchema.parse((await http().get('/v1/assistant/quota').set('authorization', `Bearer ${await userToken(u)}`).expect(200)).body);
    expect(q).toMatchObject({ premium: false, trialRemaining: 0 });
  });
  it('Premium simulé : 21e message du jour → 429 ; aucun contenu stocké côté serveur', async () => {
    const u = await createUser();
    await sql`insert into public.ai_usage (user_id, day, assistant_count, month_count) values (${u}, current_date, 20, 20)`;
    const r = await ask(u, 'viande de chameau ?', true);
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('AI_QUOTA_EXCEEDED');
    const cols = await sql`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'ai_usage'`;
    expect(cols.map((c) => c.column_name).sort()).toEqual(['assistant_count', 'day', 'month_count', 'trial_used', 'user_id']);
    const q = (await http().get('/v1/assistant/quota').set('authorization', `Bearer ${await userToken(u, true)}`).expect(200)).body;
    expect(q).toMatchObject({ premium: true, dayRemaining: 0 });
  });
});

describe('E31 export étendu aux tables des Phases 2 à 8', () => {
  it('prayer_days et dhikr_days de l\'utilisateur exportés', async () => {
    const u = await createUser();
    await sql`insert into public.consents (id, user_id, kind, policy_version, granted_at) values (${randomUUID()}, ${u}, 'sync_religious', '2026-12', now())`;
    await sql`insert into public.prayer_days (user_id, day, statuses) values (${u}, '2026-12-08', '{3,2,null,null,null}')`;
    await sql`insert into public.dhikr_days (user_id, day, formula, count, target) values (${u}, '2026-12-08', 'subhanallah', 33, 33)`;
    const r = await http().get('/v1/account/export').set('authorization', `Bearer ${await userToken(u)}`).expect(200);
    expect(r.body.prayer_days).toHaveLength(1);
    expect(r.body.dhikr_days[0].count).toBe(33);
  });
});
