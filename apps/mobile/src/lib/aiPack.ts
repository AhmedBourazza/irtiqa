/**
 * M14 côté app (E21) : téléchargement du pack de la semaine pour (langue, niveau) — AUCUNE donnée individuelle envoyée —
 * puis choix LOCAL du segment (`selectSegment`, L08). Cache 14 jours. Repli : modèles validés embarqués.
 * Interrupteur distant (`features.m14_enabled`), consentement IA et groupe témoin respectés.
 */
import { gunzipSync } from 'fflate';
import { inControlGroup, isoWeek, selectSegment, trendFrom, type SegmentContext } from '@irtiqa/core';
import { ENCOURAGEMENTS, PROPOSAL_TEMPLATES, WORD_OF_DAY, fillTemplate } from '@irtiqa/content';
import { AiPackSchema } from '@irtiqa/contracts';
import { PACKS_URL, cachedRemoteConfig } from './config';
import { kv } from './kv';
import { now } from './time';
import { useApp, type AiPackCache } from '../state/store';

const installId = (): string => {
  let id = kv.get('installId');
  if (!id) {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    kv.set('installId', id);
  }
  return id;
};

export function aiEnabled(): boolean {
  const s = useApp.getState();
  const cfg = cachedRemoteConfig();
  return cfg.features.m14_enabled && s.consents.ai_personalization && s.profile?.accountMode !== 'LOCAL_ONLY_MINOR' && !inControlGroup(installId(), cfg.control_group_rate);
}

export async function refreshPack(fetchImpl: typeof fetch = fetch): Promise<AiPackCache | null> {
  const s = useApp.getState();
  if (!aiEnabled() || !PACKS_URL || !s.profile || !s.practice) {
    if (!aiEnabled() && s.aiPack) useApp.setState({ aiPack: null }); // consentement retiré / interrupteur coupé → cache purgé
    return null;
  }
  const week = isoWeek(now());
  const cur = s.aiPack;
  if (cur && cur.week === week && cur.locale === s.profile.locale && cur.level === s.practice.level) return cur;
  try {
    const res = await fetchImpl(`${PACKS_URL}/${week}/${s.profile.locale}/${s.practice.level}.json.gz`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return cur;
    const buf = new Uint8Array(await res.arrayBuffer());
    const text = new TextDecoder().decode(buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf);
    const pack = AiPackSchema.parse(JSON.parse(text));
    const cache: AiPackCache = { week, locale: pack.locale, level: pack.level, fetchedAt: now().toISOString(), segments: pack.segments };
    useApp.setState({ aiPack: cache });
    return cache;
  } catch {
    return cur;
  }
}

function segmentContext(): SegmentContext | null {
  const s = useApp.getState();
  if (!s.profile || !s.practice) return null;
  const mode = s.practice.activeMode === 'travel' ? 'travel' : s.practice.activeMode === 'exams' ? 'exams' : 'normal';
  return { locale: s.profile.locale, tone: s.profile.gender ?? 'neutral', level: s.practice.level, fragile: 'none', mode, trend: trendFrom(null, null) };
}

/** « Mot du jour » : pack (si actif et valide) sinon modèle validé — jamais d'erreur visible (cas 8.2). */
export function wordOfDay(dayIndex: number): { text: string; source: 'ai_pack' | 'template' } {
  const s = useApp.getState();
  const locale = s.profile?.locale ?? 'fr';
  const cache = s.aiPack;
  const ctx = segmentContext();
  if (aiEnabled() && cache && ctx) {
    const seg = selectSegment(cache.segments, ctx);
    const words = seg?.value.word_of_day ?? [];
    if (words.length) return { text: words[dayIndex % words.length]!, source: seg!.value.text_source };
  }
  return { text: WORD_OF_DAY[dayIndex % WORD_OF_DAY.length]![locale], source: 'template' };
}

export function encouragementOfDay(dayIndex: number): string {
  const locale = useApp.getState().profile?.locale ?? 'fr';
  return ENCOURAGEMENTS[dayIndex % ENCOURAGEMENTS.length]![locale];
}

/** Texte d'une proposition (M14-F2) : formulation du pack si disponible, sinon modèle validé ; décision identique. */
export function proposalText(kind: 'step_up' | 'level_up' | 'lighten' | 'recovery_plan', vars: Record<string, string>): { title: string; body: string } {
  const s = useApp.getState();
  const locale = s.profile?.locale ?? 'fr';
  const ctx = segmentContext();
  if (aiEnabled() && s.aiPack && ctx) {
    const p = selectSegment(s.aiPack.segments, ctx)?.value.proposals[kind];
    if (p) return { title: p.title, body: fillTemplate(p.body, vars) };
  }
  return { title: PROPOSAL_TEMPLATES[kind].title[locale], body: fillTemplate(PROPOSAL_TEMPLATES[kind].body[locale], vars) };
}
