import type { Level } from '../types';
import { addDays, parseDayKey, weekday, type DayKey } from '../time/days';

/**
 * M7 — calendrier hégirien Umm al-Qura. Moteur 1 : `Intl` (`islamic-umalqura`).
 * Moteur 2 (repli si Hermes ne le supporte pas) : table des débuts de mois générée depuis ICU (`hijri-table.ts`).
 */
export interface HijriDate {
  year: number;
  month: number; // 1 = Muharram … 9 = Ramadan … 12 = Dhu al-Hijja
  day: number;
}

export const HIJRI_OFFSET_MIN = -2;
export const HIJRI_OFFSET_MAX = 2;

export function validateOffset(offset: number): boolean {
  return Number.isInteger(offset) && offset >= HIJRI_OFFSET_MIN && offset <= HIJRI_OFFSET_MAX;
}

/** Table : clé de jour grégorien du 1er de chaque mois hégirien, indexée par `${y}-${m}`. */
export type HijriMonthTable = Readonly<Record<string, DayKey>>;

let intlSupported: boolean | null = null;
export function intlUmalquraSupported(): boolean {
  if (intlSupported !== null) return intlSupported;
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
    intlSupported = f.resolvedOptions().calendar === 'islamic-umalqura' && /\d/.test(f.format(new Date(Date.UTC(2027, 1, 10))));
  } catch {
    intlSupported = false;
  }
  return intlSupported;
}

export function hijriFromIntl(day: DayKey): HijriDate {
  const { y, m, d } = parseDayKey(day);
  const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
  const n = (t: string) => parseInt(parts.find((p) => p.type === t)!.value, 10);
  return { year: n('year'), month: n('month'), day: n('day') };
}

export function hijriFromTable(day: DayKey, table: HijriMonthTable): HijriDate {
  let best: { key: string; start: DayKey } | null = null;
  for (const [key, start] of Object.entries(table)) {
    if (start <= day && (!best || start > best.start)) best = { key, start };
  }
  if (!best) throw new RangeError(`Date hors table : ${day}`);
  const [yy, mm] = best.key.split('-').map(Number);
  const { y, m, d } = parseDayKey(day);
  const s = parseDayKey(best.start);
  const diff = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(s.y, s.m - 1, s.d)) / 86_400_000);
  return { year: yy!, month: mm!, day: diff + 1 };
}

/** Date hégirienne avec ajustement −2 à +2 jours (M7-F1). */
export function toHijri(day: DayKey, offset = 0, table?: HijriMonthTable): HijriDate {
  if (!validateOffset(offset)) throw new RangeError('offset hors [-2, 2]');
  const shifted = addDays(day, offset);
  return table && !intlUmalquraSupported() ? hijriFromTable(shifted, table) : hijriFromIntl(shifted);
}

export const isRamadan = (h: HijriDate): boolean => h.month === 9;
export const isEidAlFitr = (h: HijriDate): boolean => h.month === 10 && h.day === 1;
export const isEidAlAdha = (h: HijriDate): boolean => h.month === 12 && h.day === 10;
/** Jours blancs : 13, 14, 15 (hors 13 Dhu al-Hijja, jour de tashriq). */
export const isWhiteDay = (h: HijriDate): boolean => [13, 14, 15].includes(h.day) && !(h.month === 12 && h.day === 13);

export type FastKind = 'ramadan' | 'monday_thursday' | 'white_days';

/** M7-F3 : visibilité des jeûnes surérogatoires (masqués Débutant, opt-in Intermédiaire, proposés Avancé). */
export function voluntaryFastVisible(level: Level, optIn: boolean): boolean {
  if (level === 'beginner') return false;
  if (level === 'intermediate') return optIn;
  return true;
}

/** Jeûnes du jour : Ramadan pour TOUS les profils ; surérogatoires selon la visibilité ; Pause → rien n'est proposé. */
export function fastsForDay(day: DayKey, h: HijriDate, level: Level, optIn: boolean, paused: boolean): FastKind[] {
  if (paused) return [];
  const out: FastKind[] = [];
  if (isRamadan(h)) out.push('ramadan');
  else if (voluntaryFastVisible(level, optIn)) {
    const wd = weekday(day);
    if (wd === 1 || wd === 4) out.push('monday_thursday');
    if (isWhiteDay(h)) out.push('white_days');
  }
  return out;
}

export const HIJRI_MONTHS = ['muharram', 'safar', 'rabi1', 'rabi2', 'jumada1', 'jumada2', 'rajab', 'shaban', 'ramadan', 'shawwal', 'dhulqada', 'dhulhijja'] as const;
