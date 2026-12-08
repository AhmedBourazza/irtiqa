import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { ENCOURAGEMENTS, PROPOSAL_TEMPLATES, WORD_OF_DAY, type Locale, type ProposalKind } from '@irtiqa/content';
import { filterGenerated, pickVariant, type FilterReason } from './filters';
import { LlmError, withRetry, type LlmLogEntry, type LlmProvider } from './provider';

/**
 * M14-F1 / F2 / F7 — génération HEBDOMADAIRE d'un pack par (langue, niveau) : aucune donnée individuelle.
 * Pack réduit (plan §0.3) : 3 tendances × ton neutre × fragile none × mode normal par (langue, niveau) → 27 segments au total.
 * Toute sortie invalide (schéma) ou rejetée (filtres) est remplacée par le modèle validé : le pack est TOUJOURS complet.
 */
export const M14_PROMPT_VERSION = 'm14-pack/v1';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export const TRENDS = ['progressing', 'stable', 'declining'] as const;
export const PROPOSAL_KINDS: readonly ProposalKind[] = ['step_up', 'level_up', 'lighten', 'recovery_plan'];

const promptDir = join(__dirname, '..', 'prompts');
export const loadPrompt = (name: string): string => readFileSync(join(promptDir, `${name}.md`), 'utf8');

const SegmentSchema = z.object({
  trend: z.enum(TRENDS),
  word_of_day: z.array(z.string()).min(1).max(14),
  encouragements: z.array(z.string()).max(10).default([]),
  proposals: z.record(z.string(), z.array(z.string()).max(3)).default({}),
});
export const PackOutputSchema = z.object({ segments: z.array(SegmentSchema).min(1).max(6) });

export interface SegmentContent {
  word_of_day: string[];
  encouragements: string[];
  proposals: Record<ProposalKind, { title: string; body: string }>;
  text_source: 'ai_pack' | 'template';
}

export interface Pack {
  week: string;
  locale: Locale;
  level: Level;
  model: string;
  prompt_version: string;
  segments: Record<string, SegmentContent>;
}

export type FallbackCause = 'switch' | 'quota' | 'error' | 'schema' | null;

export interface FilterReport {
  generated: number;
  rejected: number;
  reasons: Partial<Record<FilterReason, number>>;
  fallback: FallbackCause;
}

const key = (locale: Locale, level: Level, trend: string) => `${locale}|neutral|${level}|none|normal|${trend}`;

function templateSegment(locale: Locale): SegmentContent {
  const proposals = {} as SegmentContent['proposals'];
  for (const k of PROPOSAL_KINDS) proposals[k] = { title: PROPOSAL_TEMPLATES[k].title[locale], body: PROPOSAL_TEMPLATES[k].body[locale] };
  return {
    word_of_day: WORD_OF_DAY.map((w) => w[locale]),
    encouragements: ENCOURAGEMENTS.map((e) => e[locale]),
    proposals,
    text_source: 'template',
  };
}

/** Pack entièrement issu des modèles validés (interrupteur coupé, quota, erreur). */
export function templatePack(week: string, locale: Locale, level: Level, model = 'template'): Pack {
  const segments: Record<string, SegmentContent> = {};
  for (const t of TRENDS) segments[key(locale, level, t)] = templateSegment(locale);
  return { week, locale, level, model, prompt_version: M14_PROMPT_VERSION, segments };
}

export interface GenerateOptions {
  enabled: boolean;
  retry?: { retries?: number; baseMs?: number; sleep?: (ms: number) => Promise<void> };
  log?: (e: LlmLogEntry) => void;
}

/** La charge utile envoyée au modèle ne contient QUE la langue et le niveau (étanchéité, plan §10.5). */
export function buildPackRequest(locale: Locale, level: Level): { system: string; user: string } {
  return {
    system: loadPrompt('m14-pack/v1').replace(/\{\{locale\}\}/g, locale).replace(/\{\{level\}\}/g, level),
    user: JSON.stringify({ locale, level }),
  };
}

export async function generatePack(provider: LlmProvider, week: string, locale: Locale, level: Level, opts: GenerateOptions): Promise<{ pack: Pack; report: FilterReport }> {
  const report: FilterReport = { generated: 0, rejected: 0, reasons: {}, fallback: null };
  if (!opts.enabled) return { pack: templatePack(week, locale, level), report: { ...report, fallback: 'switch' } };

  let raw: unknown;
  try {
    const req = buildPackRequest(locale, level);
    const res = await withRetry(() => provider.generateJson({ promptVersion: M14_PROMPT_VERSION, ...req }), opts.retry);
    opts.log?.({ promptVersion: M14_PROMPT_VERSION, model: res.model, tokensIn: res.tokens.input, tokensOut: res.tokens.output, latencyMs: res.latencyMs });
    raw = res.json;
  } catch (e) {
    const cause: FallbackCause = e instanceof LlmError && e.code === 'rate_limited' ? 'quota' : 'error';
    opts.log?.({ promptVersion: M14_PROMPT_VERSION, model: provider.model, tokensIn: 0, tokensOut: 0, latencyMs: 0, error: e instanceof LlmError ? e.code : 'unknown' });
    return { pack: templatePack(week, locale, level), report: { ...report, fallback: cause } };
  }

  const parsed = PackOutputSchema.safeParse(raw);
  if (!parsed.success) return { pack: templatePack(week, locale, level, provider.model), report: { ...report, fallback: 'schema' } };

  const reject = (text: unknown, max: number): boolean => {
    report.generated++;
    const f = filterGenerated(text, max);
    if (!f.ok) {
      report.rejected++;
      for (const r of f.reasons) report.reasons[r] = (report.reasons[r] ?? 0) + 1;
    }
    return !f.ok;
  };

  const pack = templatePack(week, locale, level, provider.model);
  for (const seg of parsed.data.segments) {
    const k = key(locale, level, seg.trend);
    const fallback = templateSegment(locale);
    const words = seg.word_of_day.filter((w) => !reject(w, 200));
    const enc = seg.encouragements.filter((w) => !reject(w, 200));
    const proposals = { ...fallback.proposals };
    let anyAi = words.length > 0 || enc.length > 0;
    for (const kind of PROPOSAL_KINDS) {
      const variants = seg.proposals[kind] ?? [];
      variants.forEach((v) => reject(v, 280));
      const chosen = pickVariant(variants, 280); // M14-F2 : la plus courte des variantes valides
      if (chosen) {
        proposals[kind] = { title: fallback.proposals[kind].title, body: chosen };
        anyAi = true;
      }
    }
    pack.segments[k] = {
      word_of_day: words.length ? words : fallback.word_of_day,
      encouragements: enc.length ? enc : fallback.encouragements,
      proposals,
      text_source: anyAi ? 'ai_pack' : 'template',
    };
  }
  return { pack, report };
}
