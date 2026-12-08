import type { Level } from '../types';
import { addDays, diffDays, type DayKey } from '../time/days';

/** M6 — lecture du Coran : pagination Médine (604 pages), objectif quotidien, marque-page. */
export const QURAN_PAGES = 604;

/** Débuts de page : [sourate, verset] pour chaque page 1..604 (métadonnées Tanzil). */
export type PageStarts = ReadonlyArray<readonly [number, number]>;

export interface VerseRef {
  sura: number;
  aya: number;
}

/** Index global (0-based) d'un verset à partir du nombre de versets par sourate. */
export function verseIndex(ref: VerseRef, ayasPerSura: readonly number[]): number {
  let idx = 0;
  for (let s = 1; s < ref.sura; s++) idx += ayasPerSura[s - 1]!;
  return idx + ref.aya - 1;
}

export function clampPage(p: number): number {
  return Math.min(QURAN_PAGES, Math.max(1, Math.round(p)));
}

/** Versets [début, fin) (index globaux) affichés sur une page. */
export function pageRange(page: number, starts: PageStarts, ayasPerSura: readonly number[]): [number, number] {
  const p = clampPage(page);
  const [s, a] = starts[p - 1]!;
  const from = verseIndex({ sura: s, aya: a }, ayasPerSura);
  const total = ayasPerSura.reduce((x, y) => x + y, 0);
  if (p === QURAN_PAGES) return [from, total];
  const [s2, a2] = starts[p]!;
  return [from, verseIndex({ sura: s2, aya: a2 }, ayasPerSura)];
}

export function pageOfVerse(ref: VerseRef, starts: PageStarts, ayasPerSura: readonly number[]): number {
  const idx = verseIndex(ref, ayasPerSura);
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const [s, a] = starts[mid]!;
    if (verseIndex({ sura: s, aya: a }, ayasPerSura) <= idx) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** M6-F2 : Débutant 1 / Intermédiaire 2 / Avancé 4 pages par jour. */
export function dailyPagesTarget(level: Level): number {
  return level === 'beginner' ? 1 : level === 'intermediate' ? 2 : 4;
}

export interface ReadingProgress {
  plan: 'daily_pages';
  pages_per_day: number;
  bookmark_page: number;
  /** pages lues par jour local */
  history: Record<DayKey, number[]>;
  updated_at: string;
}

export function newReadingProgress(level: Level, now: Date): ReadingProgress {
  return { plan: 'daily_pages', pages_per_day: dailyPagesTarget(level), bookmark_page: 1, history: {}, updated_at: now.toISOString() };
}

/** Marque une page lue (une page compte une fois par jour) et déplace le marque-page. Émet `QuranPagesRead` si l'objectif est atteint. */
export function markPageRead(p: ReadingProgress, page: number, day: DayKey, now: Date): { progress: ReadingProgress; goalReached: boolean } {
  const pg = clampPage(page);
  const today = new Set(p.history[day] ?? []);
  const before = today.size;
  today.add(pg);
  const history = { ...p.history, [day]: [...today].sort((a, b) => a - b) };
  return {
    progress: { ...p, bookmark_page: pg, history, updated_at: now.toISOString() },
    goalReached: before < p.pages_per_day && today.size >= p.pages_per_day,
  };
}

export function pagesReadOn(p: ReadingProgress, day: DayKey): number {
  return p.history[day]?.length ?? 0;
}

/** Jours où l'objectif de lecture est atteint (pour la stabilisation dans la hiérarchie). */
export function quranSuccessByDay(p: ReadingProgress, today: DayKey, days = 14): Map<DayKey, boolean> {
  const m = new Map<DayKey, boolean>();
  for (let i = 0; i <= days; i++) {
    const d = addDays(today, -i);
    m.set(d, pagesReadOn(p, d) >= p.pages_per_day);
  }
  return m;
}

/** Purge l'historique au-delà de 30 jours (gratuit). */
export function trimHistory(p: ReadingProgress, today: DayKey): ReadingProgress {
  const history = Object.fromEntries(Object.entries(p.history).filter(([d]) => diffDays(d, today) < 30));
  return { ...p, history };
}
