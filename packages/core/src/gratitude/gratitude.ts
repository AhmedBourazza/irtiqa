/** Journal de gratitude (shukr) — 3 choses par jour, stocké uniquement sur le téléphone. */
import type { DayKey } from '../time/days';
import { dayStreak } from '../badges/badges';

export interface GratitudeEntry {
  day: DayKey;
  items: [string, string, string];
  updated_at: string;
}

export const GRATITUDE_MAX_LEN = 200;

/** Normalise une saisie : 3 éléments, espaces retirés, longueur bornée. Valide si les 3 sont remplis. */
export function normalizeGratitude(items: readonly string[]): { ok: boolean; items: [string, string, string] } {
  const clean = [0, 1, 2].map((i) => (items[i] ?? '').trim().slice(0, GRATITUDE_MAX_LEN)) as [string, string, string];
  return { ok: clean.every((s) => s.length > 0), items: clean };
}

export function upsertGratitude(entries: readonly GratitudeEntry[], day: DayKey, items: [string, string, string], now: Date): GratitudeEntry[] {
  const rest = entries.filter((e) => e.day !== day);
  return [...rest, { day, items, updated_at: now.toISOString() }].sort((a, b) => (a.day < b.day ? 1 : -1));
}

export function gratitudeStreak(entries: readonly GratitudeEntry[], today: DayKey): number {
  const days = new Set(entries.map((e) => e.day));
  return dayStreak(today, (d) => days.has(d));
}
