import type { Level } from '../types';
import type { PrayerName } from '../prayer/prayer';

/**
 * L08 — `core/m14.selectSegment` : choix LOCAL du segment dans le pack téléchargé (Q-T03).
 * Aucune donnée individuelle ne part : le pack est demandé par langue + niveau uniquement.
 */
export type Tone = 'brother' | 'sister' | 'neutral';
export type SegmentMode = 'normal' | 'travel' | 'exams' | 'ramadan';
export type Trend = 'progressing' | 'stable' | 'declining';

export interface SegmentContext {
  locale: 'ar' | 'fr' | 'en';
  tone: Tone;
  level: Level;
  fragile: PrayerName | 'none';
  mode: SegmentMode;
  trend: Trend;
}

export function segmentKey(c: SegmentContext): string {
  return [c.locale, c.tone, c.level, c.fragile, c.mode, c.trend].join('|');
}

/**
 * Segment exact si présent, sinon repli progressif (fragile → none, mode → normal, ton → neutral, tendance → stable).
 * null = aucun segment : l'app utilise les modèles validés embarqués.
 */
export function selectSegment<T>(segments: Readonly<Record<string, T>>, c: SegmentContext): { key: string; value: T } | null {
  const candidates: SegmentContext[] = [
    c,
    { ...c, fragile: 'none' },
    { ...c, fragile: 'none', mode: 'normal' },
    { ...c, fragile: 'none', mode: 'normal', tone: 'neutral' },
    { ...c, fragile: 'none', mode: 'normal', tone: 'neutral', trend: 'stable' },
  ];
  for (const cand of candidates) {
    const key = segmentKey(cand);
    if (key in segments) return { key, value: segments[key]! };
  }
  return null;
}

/** Tendance à partir des taux de réussite (2 semaines). */
export function trendFrom(previousRate: number | null, currentRate: number | null): Trend {
  if (previousRate === null || currentRate === null) return 'stable';
  if (currentRate - previousRate >= 0.1) return 'progressing';
  if (previousRate - currentRate >= 0.1) return 'declining';
  return 'stable';
}

/** Groupe témoin de 10 % (M14-F8, préparé) : déterministe à partir d'un identifiant d'installation. */
export function inControlGroup(installId: string, rate: number): boolean {
  // FNV-1a 32 bits + mélange final (avalanche) : répartition uniforme même pour des identifiants proches
  let h = 0x811c9dc5;
  for (let i = 0; i < installId.length; i++) h = Math.imul(h ^ installId.charCodeAt(i), 0x01000193) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 0x1_0000_0000 < rate;
}

/** Semaine ISO « 2026-W50 » (clé des packs). */
export function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t.getTime() - y0.getTime()) / 86_400_000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}
