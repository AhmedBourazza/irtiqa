import { addDays, dayKey, diffDays, type DayKey } from '../time/days';

/** M3 — compteur tasbih : incrément, annulation, objectif borné, remise à zéro à minuit LOCAL. */
export const DHIKR_TARGET_MIN = 1;
export const DHIKR_TARGET_MAX = 1000;

export type Formula = 'astaghfirullah' | 'subhanallah' | 'alhamdulillah' | 'allahu_akbar' | 'la_ilaha_illallah' | 'salawat';
export const FORMULAS: readonly Formula[] = ['astaghfirullah', 'subhanallah', 'alhamdulillah', 'allahu_akbar', 'la_ilaha_illallah', 'salawat'];

export interface TasbihState {
  day: DayKey;
  formula: Formula;
  count: number;
  target: number;
  goalReachedEmitted: boolean;
  last_tap_at: string | null;
}

export interface DhikrDayRow {
  day: DayKey;
  formula: Formula;
  count: number;
  target: number;
  updated_at: string;
}

export function validateTarget(target: number): { ok: true } | { ok: false; reason: 'range' } {
  return Number.isInteger(target) && target >= DHIKR_TARGET_MIN && target <= DHIKR_TARGET_MAX ? { ok: true } : { ok: false, reason: 'range' };
}

export function newTasbih(now: Date, formula: Formula, target: number, timeZone?: string): TasbihState {
  return { day: dayKey(now, timeZone), formula, count: 0, target, goalReachedEmitted: false, last_tap_at: null };
}

/** Bascule de jour : archive la journée écoulée et repart de 0 (le compteur est conservé tant que le jour ne change pas). */
export function rollover(s: TasbihState, now: Date, timeZone?: string): { state: TasbihState; archived: DhikrDayRow | null } {
  const today = dayKey(now, timeZone);
  if (today === s.day) return { state: s, archived: null };
  return {
    state: { ...s, day: today, count: 0, goalReachedEmitted: false, last_tap_at: null },
    archived: s.count > 0 ? { day: s.day, formula: s.formula, count: s.count, target: s.target, updated_at: now.toISOString() } : null,
  };
}

/** Incrément (aucun tap perdu : opération pure, appliquée dans l'ordre). Émet `DhikrGoalReached` une seule fois par jour. */
export function increment(s: TasbihState, now: Date, timeZone?: string): { state: TasbihState; archived: DhikrDayRow | null; goalReached: boolean } {
  const r = rollover(s, now, timeZone);
  const count = r.state.count + 1;
  const goalReached = !r.state.goalReachedEmitted && count >= r.state.target;
  return {
    state: { ...r.state, count, goalReachedEmitted: r.state.goalReachedEmitted || goalReached, last_tap_at: now.toISOString() },
    archived: r.archived,
    goalReached,
  };
}

/** « Annuler le dernier » : jamais en dessous de 0. */
export function undoLast(s: TasbihState): TasbihState {
  return { ...s, count: Math.max(0, s.count - 1) };
}

export function setFormula(s: TasbihState, formula: Formula): TasbihState {
  return formula === s.formula ? s : { ...s, formula, count: 0, goalReachedEmitted: false };
}

/** M3-F4 : totaux par jour (gratuit = 30 derniers jours), sans comparaison. */
export function dailyTotals(rows: readonly DhikrDayRow[], today: DayKey, days: 7 | 30 | 1 = 7): { day: DayKey; count: number }[] {
  const n = Math.min(days, 30);
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1)).map((day) => ({
    day,
    count: rows.filter((r) => r.day === day).reduce((a, r) => a + r.count, 0),
  }));
}

export function withinFreeHistory(day: DayKey, today: DayKey): boolean {
  const d = diffDays(day, today);
  return d >= 0 && d < 30;
}
