/** Texte du Coran embarqué (Tanzil Uthmani, hors ligne, M6-F1) et pagination Médine. */
import { pageRange, type PageStarts } from '@irtiqa/core';

export interface Sura {
  index: number;
  start: number;
  ayas: number;
  name: string;
  tname: string;
  ename: string;
  type: string;
}
interface QuranData {
  source: string;
  suras: Sura[];
  pages: [number, number][];
  verses: string[];
  sha256: string;
}

let data: QuranData | null = null;
export function quran(): QuranData {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!data) data = require('@irtiqa/content/data/quran.json') as QuranData;
  return data;
}

export const suras = (): Sura[] => quran().suras;
export const ayasPerSura = (): number[] => quran().suras.map((s) => s.ayas);

/** Versets d'une page, groupés par sourate : { sura, aya, text }. */
export function pageVerses(page: number): { sura: number; aya: number; text: string }[] {
  const q = quran();
  const [from, to] = pageRange(page, q.pages as unknown as PageStarts, ayasPerSura());
  const out: { sura: number; aya: number; text: string }[] = [];
  for (let i = from; i < to; i++) {
    let s = 0;
    while (s + 1 < q.suras.length && q.suras[s + 1]!.start <= i) s++;
    out.push({ sura: s + 1, aya: i - q.suras[s]!.start + 1, text: q.verses[i]! });
  }
  return out;
}

export function firstPageOf(sura: number): number {
  const pages = quran().pages;
  const idx = pages.findIndex(([s]) => s >= sura);
  if (idx < 0) return 604;
  // une sourate peut commencer au milieu d'une page : la page précédente si le début n'est pas au verset 1
  const [s, a] = pages[idx]!;
  return s === sura && a === 1 ? idx + 1 : Math.max(1, idx);
}

/** Traductions Quran Foundation par langue (E31) : 31 = Hamidullah (fr), 20 = Saheeh International (en). */
export const TRANSLATION_BY_LOCALE: Record<string, number | null> = { fr: 31, en: 20, ar: null };
export const DEFAULT_RECITER = 7;

/** Texte d'un verset (Tanzil, hors ligne). */
export function verseText(sura: number, aya: number): string {
  const q = quran();
  return q.verses[q.suras[sura - 1]!.start + aya - 1] ?? '';
}

/** Page Médine contenant un verset. */
export function pageOfVerse(sura: number, aya: number): number {
  const pages = quran().pages;
  let page = 1;
  pages.forEach(([s, a], i) => {
    if (s < sura || (s === sura && a <= aya)) page = i + 1;
  });
  return page;
}

/**
 * Verset du jour : sélection éditoriale de versets courts d'espoir et de constance, cités depuis le texte Tanzil
 * (texte coranique authentique, aucune traduction affichée hors ligne ; la traduction reste disponible dans le lecteur).
 */
export const VERSES_OF_DAY: readonly [number, number][] = [
  [13, 28], [94, 5], [2, 152], [39, 53], [65, 3], [2, 286], [3, 139], [20, 114], [29, 69], [2, 186], [93, 5], [2, 153], [16, 128], [11, 115],
];

export function verseOfDay(dayIndex: number): { sura: number; aya: number; text: string; page: number } {
  const n = VERSES_OF_DAY.length;
  const [sura, aya] = VERSES_OF_DAY[((dayIndex % n) + n) % n]!;
  return { sura, aya, text: verseText(sura, aya), page: pageOfVerse(sura, aya) };
}
