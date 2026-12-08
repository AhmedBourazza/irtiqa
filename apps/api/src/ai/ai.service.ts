import { Inject, Injectable, Logger } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Sql } from 'postgres';
import {
  GeminiProvider,
  LlmError,
  generatePack,
  type FilterReport,
  type LlmLogEntry,
  type LlmProvider,
  type LlmRequest,
  type LlmResponse,
  type Pack,
  type Passage,
} from '@irtiqa/ai';
import { API_CONFIG, SQL, type ApiConfig } from '../config';

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');
export const PACK_STORE = Symbol('PACK_STORE');

/** Stockage des packs E21 : `ai-packs/<semaine>/<locale>/<niveau>.json.gz`. */
export interface PackStore {
  put(path: string, gz: Buffer): Promise<string>;
}

export class FsPackStore implements PackStore {
  constructor(private readonly dir: string) {}
  async put(path: string, gz: Buffer): Promise<string> {
    const full = join(this.dir, path);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, gz);
    return `ai-packs/${path}`;
  }
}

export class SupabasePackStore implements PackStore {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}
  async put(path: string, gz: Buffer): Promise<string> {
    const res = await this.fetchImpl(`${this.url}/storage/v1/object/ai-packs/${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.serviceKey}`, 'content-type': 'application/gzip', 'x-upsert': 'true', 'cache-control': 'max-age=3600' },
      body: new Uint8Array(gz),
    });
    if (!res.ok) throw new Error(`storage ${res.status}`);
    return `ai-packs/${path}`;
  }
}

/** Sans clé : M14 se replie sur les modèles validés (cause « error ») — aucun texte inventé hors ligne. */
export class UnavailableProvider implements LlmProvider {
  readonly model = 'none';
  async generateJson(): Promise<LlmResponse> {
    throw new LlmError(503, 'upstream');
  }
}

/**
 * Assistant sans clé (dev / démo) : réponse EXTRACTIVE déterministe composée des passages récupérés et de leurs
 * références (jamais de texte inventé). Remplacé par Gemini dès que `GEMINI_API_KEY` est fournie.
 */
export class ExtractiveProvider implements LlmProvider {
  readonly model = 'extractive-local';
  async generateJson(req: LlmRequest): Promise<LlmResponse> {
    const { passages } = JSON.parse(req.user) as { passages: Passage[] };
    const top = passages.slice(0, 3);
    const divergence = top.some((p) => /hanaf|malik|chafi|shafi|hanbal|écoles|schools|المذاهب/i.test(p.text));
    return {
      json: { answer: top.map((p) => `• ${p.text}`).join('\n'), citations: top.map((p) => ({ source: p.source, ref: p.ref })), divergence },
      model: this.model,
      tokens: { input: 0, output: 0 },
      latencyMs: 0,
    };
  }
}

export function makeProviders(config: ApiConfig): { m14: LlmProvider; assistant: LlmProvider } {
  if (config.geminiApiKey) {
    const g = new GeminiProvider(config.geminiApiKey, config.geminiModel);
    return { m14: g, assistant: g };
  }
  return { m14: new UnavailableProvider(), assistant: new ExtractiveProvider() };
}

export interface M14RunResult {
  week: string;
  published: Array<{ locale: string; level: string; path: string; text_source: string; report: FilterReport }>;
  kept: Array<{ locale: string; level: string; cause: string }>;
}

const LOCALES = ['ar', 'fr', 'en'] as const;
const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;

@Injectable()
export class AiService {
  private readonly logger = new Logger('AI');

  constructor(
    @Inject(SQL) private readonly sql: Sql,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(LLM_PROVIDER) private readonly providers: { m14: LlmProvider; assistant: LlmProvider },
    @Inject(PACK_STORE) private readonly store: PackStore,
  ) {}

  /** Journal sans contenu : modèle, version de prompt, tokens, latence, code d'erreur. */
  readonly log = (e: LlmLogEntry): void => this.logger.log(JSON.stringify(e));

  async switchEnabled(name: 'assistant' | 'm14'): Promise<boolean> {
    const envOn = name === 'm14' ? this.config.m14Enabled : this.config.assistantEnabled;
    if (!envOn) return false;
    const [row] = await this.sql<{ enabled: boolean }[]>`select enabled from public.ai_switches where name = ${name}`;
    return row?.enabled ?? true;
  }

  /** E36 — un pack par (langue, niveau) ; échec (quota, erreur) → le pack précédent reste en place. */
  async runM14(week: string, opts: { retry?: { sleep?: (ms: number) => Promise<void> } } = {}): Promise<M14RunResult> {
    const enabled = await this.switchEnabled('m14');
    const result: M14RunResult = { week, published: [], kept: [] };
    for (const locale of LOCALES) {
      for (const level of LEVELS) {
        const { pack, report } = await generatePack(this.providers.m14, week, locale, level, { enabled, retry: opts.retry, log: this.log });
        if (report.fallback === 'quota' || report.fallback === 'error' || report.fallback === 'switch') {
          result.kept.push({ locale, level, cause: report.fallback });
          continue;
        }
        const path = await this.publish(pack);
        await this.sql`
          insert into public.ai_segment_packs (week, locale, level, storage_path, model, prompt_version, filter_report)
          values (${week}, ${locale}, ${level}, ${path}, ${pack.model}, ${pack.prompt_version}, ${this.sql.json(report as never)})
          on conflict (week, locale, level) do update
            set storage_path = excluded.storage_path, model = excluded.model, prompt_version = excluded.prompt_version,
                filter_report = excluded.filter_report, created_at = now()`;
        const sources = new Set(Object.values(pack.segments).map((s) => s.text_source));
        result.published.push({ locale, level, path, text_source: sources.has('ai_pack') ? 'ai_pack' : 'template', report });
      }
    }
    return result;
  }

  private publish(pack: Pack): Promise<string> {
    return this.store.put(`${pack.week}/${pack.locale}/${pack.level}.json.gz`, gzipSync(Buffer.from(JSON.stringify(pack))));
  }

  /** E42 — coupe-circuit budgétaire : coût ≥ budget → interrupteurs IA coupés (repli modèles validés). */
  async budgetAlert(costAmount: number, budgetAmount: number): Promise<{ switched: boolean }> {
    if (!(budgetAmount > 0) || costAmount < budgetAmount) return { switched: false };
    await this.sql`update public.ai_switches set enabled = false, reason = 'budget', updated_at = now()`;
    this.logger.warn(JSON.stringify({ event: 'ai_budget_cutoff', ratio: Number((costAmount / budgetAmount).toFixed(2)) }));
    return { switched: true };
  }

  /** Recherche hybride (plein texte + vecteur si disponible) fusionnée par RRF en SQL. */
  async retrieve(query: string, locale: string): Promise<Passage[]> {
    const rows = await this.sql<{ chunk_id: string; source: string; ref: string; grade: string | null; text: string }[]>`
      select chunk_id, source, ref, grade, text from public.rag_search(${query}, null, ${locale}, 6)`;
    return rows.map((r) => ({ id: r.chunk_id, source: r.source, ref: r.ref, grade: r.grade, text: r.text }));
  }

  get assistantProvider(): LlmProvider {
    return this.providers.assistant;
  }
}
