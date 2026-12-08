import { Controller, Get, Header, Inject, Param, ParseIntPipe, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import type { ApiConfig } from '../config';
import { ProblemException } from '../common/problem';

/**
 * E32 / E33 / E34 — proxy du Coran derrière l'interface `QuranProvider` (Quran Foundation en prod, API publique
 * quran.com v4 en dev). Cache HTTP 30 jours côté client + cache mémoire côté API ; panne amont → 503
 * `QURAN_UPSTREAM_UNAVAILABLE` (l'app garde le texte arabe embarqué hors ligne).
 */
export interface QuranProvider {
  translation(translationId: number, chapter: number): Promise<unknown>;
  tafsir(tafsirId: number, chapter: number): Promise<unknown>;
  audio(reciterId: number, chapter: number): Promise<unknown>;
}

export const QURAN_PROVIDER = Symbol('QURAN_PROVIDER');
export const CACHE_30_DAYS = 'public, max-age=2592000, immutable';
/** Tafsirs réservés au Premium (Ibn Kathir : contrôle Premium, E33). Identifiants quran.com. */
export const PREMIUM_TAFSIRS = new Set([169, 14]);

export class UpstreamError extends Error {}

/** Instancié par fabrique (cf. app.ts) : `fetchImpl` injectable pour les tests. */
export class HttpQuranProvider implements QuranProvider {
  private readonly cache = new Map<string, { at: number; body: unknown }>();
  constructor(
    private readonly config: Pick<ApiConfig, 'quranUpstream'>,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async get(path: string): Promise<unknown> {
    const hit = this.cache.get(path);
    if (hit && Date.now() - hit.at < 24 * 3600e3) return hit.body;
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.config.quranUpstream}${path}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    } catch {
      throw new UpstreamError('network');
    }
    if (!res.ok) throw new UpstreamError(String(res.status));
    const body = await res.json();
    if (this.cache.size > 500) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(path, { at: Date.now(), body });
    return body;
  }

  translation(id: number, chapter: number) {
    return this.get(`/quran/translations/${id}?chapter_number=${chapter}`);
  }
  tafsir(id: number, chapter: number) {
    return this.get(`/quran/tafsirs/${id}?chapter_number=${chapter}`);
  }
  audio(reciter: number, chapter: number) {
    return this.get(`/chapter_recitations/${reciter}/${chapter}`);
  }
}

const chapterOk = (c: number) => {
  if (c < 1 || c > 114) throw new ProblemException(400, 'VALIDATION_FAILED', 'chapter must be 1..114');
};

async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof UpstreamError) throw new ProblemException(503, 'QURAN_UPSTREAM_UNAVAILABLE', 'The Quran provider is unavailable, the embedded Arabic text remains available');
    throw e;
  }
}

@Controller('v1/quran')
export class QuranController {
  constructor(@Inject(QURAN_PROVIDER) private readonly quran: QuranProvider) {}

  /** E32 — traduction d'une sourate (sans authentification, débit limité). */
  @Get('translations/:id/chapters/:chapter')
  @Header('cache-control', CACHE_30_DAYS)
  translation(@Param('id', ParseIntPipe) id: number, @Param('chapter', ParseIntPipe) chapter: number) {
    chapterOk(chapter);
    return guarded(() => this.quran.translation(id, chapter));
  }

  /** E33 — tafsir (Ibn Kathir : Premium ; contrôle effectif avec RevenueCat en Phase 9, cf. rapport). */
  @Get('tafsir/:id/chapters/:chapter')
  @Header('cache-control', CACHE_30_DAYS)
  async tafsir(@Param('id', ParseIntPipe) id: number, @Param('chapter', ParseIntPipe) chapter: number, @Res({ passthrough: true }) reply: FastifyReply) {
    chapterOk(chapter);
    if (PREMIUM_TAFSIRS.has(id)) {
      reply.header('cache-control', 'private, no-store');
      throw new ProblemException(403, 'PREMIUM_REQUIRED', 'This tafsir requires Premium');
    }
    return guarded(() => this.quran.tafsir(id, chapter));
  }

  /** E34 — métadonnées et URL audio d'un récitateur pour une sourate. */
  @Get('audio/:reciter/chapters/:chapter')
  @Header('cache-control', CACHE_30_DAYS)
  audio(@Param('reciter', ParseIntPipe) reciter: number, @Param('chapter', ParseIntPipe) chapter: number) {
    chapterOk(chapter);
    return guarded(() => this.quran.audio(reciter, chapter));
  }
}
