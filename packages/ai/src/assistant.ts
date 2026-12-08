import { z } from 'zod';
import { classifyQuestion, pseudonymize, type QuestionClass } from './classify';
import { filterGenerated } from './filters';
import { loadPrompt } from './m14';
import { withRetry, type LlmLogEntry, type LlmProvider } from './provider';
import { verifyCitations, type Citation, type Passage } from './rag';
import { DISCLAIMER, NEUTRAL_REFUSAL, NO_SOURCE, REFER_SCHOLAR, type Locale } from './texts';

/**
 * M8 — pipeline de l'assistant (Architecture §7) :
 * 1. classification préalable (détresse → écran d'aide AVANT toute réponse ; extrémisme / violence / sexuel → refus neutre) ;
 * 2. pseudonymisation ; 3. recherche hybride (RRF) ; 4. génération sur les seuls passages ; 5. vérification des citations ;
 * 6. disclaimer systématique. Aucune donnée de profil, de lutte ou d'humeur n'est jamais transmise.
 */
export const ASSISTANT_PROMPT_VERSION = 'assistant/v1';

export type AssistantResult =
  | { kind: 'distress'; classification: 'distress' }
  | { kind: 'refusal'; classification: QuestionClass; answer: string; citations: []; disclaimer: string }
  | { kind: 'no_source'; classification: QuestionClass; answer: string; citations: []; disclaimer: string }
  | { kind: 'answer'; classification: QuestionClass; answer: string; citations: Citation[]; divergence: boolean; disclaimer: string; rejectedCitations: number };

const AnswerSchema = z.object({
  answer: z.string().nullable(),
  citations: z.array(z.object({ source: z.string(), ref: z.string() })).default([]),
  divergence: z.boolean().default(false),
});

export interface AssistantDeps {
  provider: LlmProvider;
  retrieve: (query: string, locale: Locale) => Promise<Passage[]>;
  log?: (e: LlmLogEntry) => void;
  retry?: { retries?: number; baseMs?: number; sleep?: (ms: number) => Promise<void> };
}

/** Charge utile envoyée au modèle : question pseudonymisée + passages. Rien d'autre (vérifié par les tests d'étanchéité). */
export function buildAssistantRequest(question: string, locale: Locale, passages: readonly Passage[]): { system: string; user: string } {
  return {
    system: loadPrompt('assistant/v1').replace(/\{\{locale\}\}/g, locale),
    user: JSON.stringify({ question, passages: passages.map((p) => ({ source: p.source, ref: p.ref, grade: p.grade ?? null, text: p.text })) }),
  };
}

export async function answerQuestion(rawQuestion: string, locale: Locale, deps: AssistantDeps): Promise<AssistantResult> {
  const classification = classifyQuestion(rawQuestion);
  const disclaimer = DISCLAIMER[locale];
  if (classification === 'distress') return { kind: 'distress', classification };
  if (classification === 'extremism' || classification === 'violence' || classification === 'sexual_explicit') {
    return { kind: 'refusal', classification, answer: NEUTRAL_REFUSAL[locale], citations: [], disclaimer };
  }

  const question = pseudonymize(rawQuestion);
  const passages = await deps.retrieve(question, locale);
  const noSource = (): AssistantResult => ({ kind: 'no_source', classification, answer: NO_SOURCE[locale], citations: [], disclaimer });
  if (passages.length === 0) return noSource();

  const req = buildAssistantRequest(question, locale, passages);
  const res = await withRetry(() => deps.provider.generateJson({ promptVersion: ASSISTANT_PROMPT_VERSION, ...req, temperature: 0.2 }), deps.retry);
  deps.log?.({ promptVersion: ASSISTANT_PROMPT_VERSION, model: res.model, tokensIn: res.tokens.input, tokensOut: res.tokens.output, latencyMs: res.latencyMs });

  const parsed = AnswerSchema.safeParse(res.json);
  if (!parsed.success || !parsed.data.answer) return noSource();
  const { verified, rejected } = verifyCitations(parsed.data.citations, passages);
  if (verified.length === 0) return noSource(); // 0 citation non vérifiée : sans source vérifiée, pas de réponse

  const f = filterGenerated(parsed.data.answer, 4000);
  if (f.reasons.some((r) => r === 'violence' || r === 'extreme' || r === 'guilt' || r === 'struggle_named')) {
    return { kind: 'refusal', classification, answer: NEUTRAL_REFUSAL[locale], citations: [], disclaimer };
  }
  const divergence = parsed.data.divergence || classification === 'fatwa_request';
  const answer = divergence ? `${parsed.data.answer}\n\n${REFER_SCHOLAR[locale]}` : parsed.data.answer;
  return { kind: 'answer', classification, answer, citations: verified, divergence, disclaimer, rejectedCitations: rejected };
}

/** M8-F1 — quotas : 3 questions d'essai (gratuit, à vie), 20 / jour et 200 / mois (Premium). */
export const QUOTAS = { trial: 3, daily: 20, monthly: 200 } as const;

export function quotaDecision(input: { premium: boolean; trialUsed: number; dayCount: number; monthCount: number }): { allowed: boolean; reason: 'trial_exhausted' | 'daily' | 'monthly' | null } {
  if (!input.premium) return input.trialUsed >= QUOTAS.trial ? { allowed: false, reason: 'trial_exhausted' } : { allowed: true, reason: null };
  if (input.dayCount >= QUOTAS.daily) return { allowed: false, reason: 'daily' };
  if (input.monthCount >= QUOTAS.monthly) return { allowed: false, reason: 'monthly' };
  return { allowed: true, reason: null };
}
