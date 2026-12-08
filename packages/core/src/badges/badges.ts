/**
 * Badges (succès) — calcul PUR à partir de données locales. Aucune donnée n'est envoyée.
 * Les badges liés à « Mes défis » ne reçoivent que des nombres (meilleur streak, retour après rechute),
 * jamais le type ni le nom du défi.
 */
import { addDays, type DayKey } from '../time/days';

export type BadgeId =
  | 'fajr_bronze'
  | 'fajr_gold'
  | 'full_stack'
  | 'pillar'
  | 'first_page'
  | 'khatm'
  | 'dhikr_master'
  | 'clean30'
  | 'warrior90'
  | 'comeback'
  | 'early_bird'
  | 'on_fire'
  | 'gratitude';

export interface BadgeDef {
  id: BadgeId;
  emoji: string;
  tier: 'bronze' | 'silver' | 'gold';
}

export const BADGES: readonly BadgeDef[] = [
  { id: 'fajr_bronze', emoji: '🌅', tier: 'bronze' },
  { id: 'fajr_gold', emoji: '🌅', tier: 'gold' },
  { id: 'full_stack', emoji: '🕌', tier: 'silver' },
  { id: 'pillar', emoji: '🕌', tier: 'gold' },
  { id: 'first_page', emoji: '📖', tier: 'bronze' },
  { id: 'khatm', emoji: '📖', tier: 'gold' },
  { id: 'dhikr_master', emoji: '📿', tier: 'silver' },
  { id: 'clean30', emoji: '💪', tier: 'silver' },
  { id: 'warrior90', emoji: '💪', tier: 'gold' },
  { id: 'comeback', emoji: '🦁', tier: 'gold' },
  { id: 'early_bird', emoji: '🐦', tier: 'bronze' },
  { id: 'on_fire', emoji: '🔥', tier: 'bronze' },
  { id: 'gratitude', emoji: '🤲', tier: 'silver' },
];

export interface BadgeInputs {
  today: DayKey;
  /** statuts des 5 prières par jour (0 = pas prié, 5 = pause, null = non renseigné). */
  prayerDays: Readonly<Record<DayKey, { statuses: readonly (number | null)[] }>>;
  quranPagesRead: number;
  khatm: boolean;
  istighfarTotal: number;
  /** meilleur streak (actuel ou record) parmi les défis — un nombre, rien d'autre. */
  struggleBest: number;
  /** a déjà rechuté ET le streak actuel dépasse 7 jours. */
  comeback: boolean;
  openDays: readonly DayKey[];
  openedBeforeFajr: boolean;
  gratitudeStreak: number;
}

const prayed = (s: number | null | undefined) => s === 1 || s === 2 || s === 3 || s === 4;

/** Jours consécutifs qui satisfont `ok`, en finissant aujourd'hui (ou hier si aujourd'hui n'est pas encore validé). */
export function dayStreak(today: DayKey, ok: (d: DayKey) => boolean): number {
  let d = ok(today) ? today : addDays(today, -1);
  let n = 0;
  while (ok(d) && n < 10_000) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function fajrStreak(i: Pick<BadgeInputs, 'today' | 'prayerDays'>): number {
  return dayStreak(i.today, (d) => prayed(i.prayerDays[d]?.statuses[0]));
}

export function fivePrayersStreak(i: Pick<BadgeInputs, 'today' | 'prayerDays'>): number {
  return dayStreak(i.today, (d) => {
    const s = i.prayerDays[d]?.statuses;
    return !!s && s.length === 5 && s.every(prayed);
  });
}

export function earnedBadges(i: BadgeInputs): BadgeId[] {
  const fajr = fajrStreak(i);
  const five = fivePrayersStreak(i);
  const open = new Set(i.openDays);
  const fire = dayStreak(i.today, (d) => open.has(d));
  const out: BadgeId[] = [];
  if (fajr >= 7) out.push('fajr_bronze');
  if (fajr >= 30) out.push('fajr_gold');
  if (five >= 7) out.push('full_stack');
  if (five >= 90) out.push('pillar');
  if (i.quranPagesRead >= 1) out.push('first_page');
  if (i.khatm) out.push('khatm');
  if (i.istighfarTotal >= 1000) out.push('dhikr_master');
  if (i.struggleBest >= 30) out.push('clean30');
  if (i.struggleBest >= 90) out.push('warrior90');
  if (i.comeback) out.push('comeback');
  if (i.openedBeforeFajr) out.push('early_bird');
  if (fire >= 7) out.push('on_fire');
  if (i.gratitudeStreak >= 7) out.push('gratitude');
  return out;
}

/** Badges débloqués pour la première fois (jamais retirés ensuite). */
export function newlyEarned(already: readonly BadgeId[], i: BadgeInputs): BadgeId[] {
  const have = new Set(already);
  return earnedBadges(i).filter((b) => !have.has(b));
}
