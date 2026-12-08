import { addDays, dayKey, diffDays, type DayKey } from '../time/days';

/**
 * MOD-07 Mes défis 🔒 — domaine pur. Données LOCALES uniquement (C0) : ce module n'importe
 * ni sync, ni analytics, ni IA (règle dependency-cruiser DoD-4).
 */
export type StruggleType =
  | 'masturbation_porn'
  | 'digital'
  | 'motivation'
  | 'social_pressure'
  | 'bad_company'
  | 'anger'
  | 'anxiety'
  | 'screen_time'
  | 'procrastination'
  | 'self_esteem'
  | 'gossip'
  | 'music'
  | 'sleep_fajr'
  | 'free';

/** Type de suivi de chaque lutte (M4-F7). L'anxiété / déprime n'a JAMAIS de streak « sans déprime ». */
export const TRACKING: Record<StruggleType, 'streak' | 'checkin_streak' | 'cumulative' | 'mood'> = {
  masturbation_porn: 'streak',
  digital: 'checkin_streak',
  motivation: 'checkin_streak',
  social_pressure: 'cumulative',
  bad_company: 'checkin_streak',
  anger: 'streak',
  anxiety: 'mood',
  screen_time: 'checkin_streak', // « as-tu respecté ta limite ? »
  procrastination: 'checkin_streak', // « as-tu avancé sur ton objectif ? »
  self_esteem: 'mood', // humeur, jamais de streak
  gossip: 'streak', // jours sans médire
  music: 'streak',
  sleep_fajr: 'checkin_streak', // « couché avant minuit ? »
  free: 'streak',
};

export interface Struggle {
  id: string;
  type: StruggleType;
  label: string | null;
  started_at: string; // jour local YYYY-MM-DD
  record_days: number;
  cumulative_count: number;
  rule_text: string | null;
  tier: number;
  lock_enabled: boolean;
  active: boolean;
  created_at: string;
}

export interface Relapse {
  id: string;
  struggle_id: string;
  occurred_at: string;
  undone_at: string | null;
}

export type CheckinKind = 'mood' | 'limit_respected' | 'prayed_despite_pressure';
export type Mood = 'very_bad' | 'bad' | 'ok' | 'good' | 'very_good';
export interface Checkin {
  id: string;
  struggle_id: string;
  day: DayKey;
  kind: CheckinKind;
  value: string; // 'yes' | 'no' | Mood
}

export const MAX_BACKDATE_DAYS = 90;
export const UNDO_WINDOW_MS = 10 * 60_000;
export const TIERS = [3, 7, 14, 30, 60, 90] as const;
export const MILESTONES = [1, 3, 7, 14, 30, 60, 90] as const;

/** Départ antidaté accepté jusqu'à −90 jours ; −91 refusé ; jamais dans le futur. */
export function validateStart(start: DayKey, today: DayKey): boolean {
  const d = diffDays(start, today);
  return d >= 0 && d <= MAX_BACKDATE_DAYS;
}

function lastRelapseDay(relapses: readonly Relapse[], timeZone?: string): DayKey | null {
  const active = relapses.filter((r) => !r.undone_at).map((r) => r.occurred_at).sort();
  const last = active[active.length - 1];
  return last ? dayKey(new Date(last), timeZone) : null;
}

/** Streak en jours locaux depuis le départ ou la dernière rechute non annulée (robuste au changement d'heure). */
export function streakDays(s: Struggle, relapses: readonly Relapse[], now: Date, timeZone?: string): number {
  const today = dayKey(now, timeZone);
  const from = lastRelapseDay(relapses.filter((r) => r.struggle_id === s.id), timeZone) ?? s.started_at;
  return Math.max(0, diffDays(from > s.started_at ? from : s.started_at, today));
}

/** Rechute : compteur à 0, record conservé (jamais baissé). */
export function relapse(s: Struggle, relapses: readonly Relapse[], now: Date, id: string, timeZone?: string): { struggle: Struggle; relapse: Relapse; previousStreak: number } {
  const current = streakDays(s, relapses, now, timeZone);
  return {
    struggle: { ...s, record_days: Math.max(s.record_days, current), tier: previousTier(s.tier) },
    relapse: { id, struggle_id: s.id, occurred_at: now.toISOString(), undone_at: null },
    previousStreak: current,
  };
}

/** Annulation possible pendant 10 minutes (9:59 → oui, 10:01 → non). */
export function canUndo(r: Relapse, now: Date): boolean {
  return !r.undone_at && now.getTime() - Date.parse(r.occurred_at) <= UNDO_WINDOW_MS;
}

export function undoRelapse(r: Relapse, now: Date): Relapse | null {
  return canUndo(r, now) ? { ...r, undone_at: now.toISOString() } : null;
}

/** M4-F8 : palier courant = premier palier non atteint ; rechute → palier précédent, sans message négatif. */
export function tierFor(streak: number): number {
  return TIERS.find((t) => t > streak) ?? TIERS[TIERS.length - 1]!;
}
export function previousTier(tier: number): number {
  const i = TIERS.indexOf(tier as (typeof TIERS)[number]);
  return i <= 0 ? TIERS[0] : TIERS[i - 1]!;
}

export type MessageKey =
  | 'milestone'
  | 'record_equaled'
  | 'record_beaten'
  | 'after_relapse'
  | null;

/** M4-F4 : message du jour selon le palier, le record et le retour après rechute. */
export function encouragement(streak: number, record: number, hadRelapse: boolean): { key: MessageKey; days: number } {
  if (record > 0 && streak === record) return { key: 'record_equaled', days: streak };
  if (record > 0 && streak === record + 1) return { key: 'record_beaten', days: streak };
  if ((MILESTONES as readonly number[]).includes(streak)) return { key: 'milestone', days: streak };
  if (hadRelapse && streak === 0) return { key: 'after_relapse', days: 0 };
  return { key: null, days: streak };
}

/** Check-ins (M4-F7) : limite respectée « oui » → +1, « non » → 0 ; série de jours consécutifs. */
export function checkinStreak(checkins: readonly Checkin[], today: DayKey): number {
  const byDay = new Map(checkins.filter((c) => c.kind !== 'mood').map((c) => [c.day, c.value]));
  let streak = 0;
  for (let k = 0; k < 3650; k++) {
    const v = byDay.get(addDays(today, -k));
    if (v === undefined) {
      if (k === 0) continue; // check-in du soir pas encore fait
      break;
    }
    if (v !== 'yes') break;
    streak++;
  }
  return streak;
}

/** Pression sociale : compteur cumulé (« j'ai prié malgré la pression »). */
export function cumulativeCount(checkins: readonly Checkin[]): number {
  return checkins.filter((c) => c.kind === 'prayed_despite_pressure' && c.value === 'yes').length;
}

/** 3 check-ins d'humeur « très mal » d'affilée → `DistressThresholdReached` (ouverture de l'aide). */
export function distressReached(checkins: readonly Checkin[]): boolean {
  const moods = checkins.filter((c) => c.kind === 'mood').sort((a, b) => a.day.localeCompare(b.day));
  const last3 = moods.slice(-3);
  return last3.length === 3 && last3.every((c) => c.value === 'very_bad');
}

/** Verrou PIN : délai croissant après 5 essais erronés (30 s, 60 s, 120 s…). */
export function pinLockoutMs(failedAttempts: number): number {
  if (failedAttempts < 5) return 0;
  return 30_000 * 2 ** (failedAttempts - 5);
}
