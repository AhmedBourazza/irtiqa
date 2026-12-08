import type { Level } from '../types';
import { isSuccess, STATUS, type ActiveMode, type PrayerDayRow } from '../prayer/prayer';
import { addDays, diffDays, type DayKey } from '../time/days';

/** M5-F1 : hiérarchie Prière → Dhikr → Coran → Sunna. Les luttes sont hors hiérarchie. */
export type GoalType = 'prayer' | 'dhikr' | 'quran' | 'sunna';
export type GoalStatus = 'locked' | 'active' | 'stabilized' | 'paused';
export const GOAL_ORDER: readonly GoalType[] = ['prayer', 'dhikr', 'quran', 'sunna'];

export interface Goal {
  id: string;
  type: GoalType;
  rank: number;
  target: number;
  status: GoalStatus;
  stabilized_at: string | null;
  updated_at: string;
}

/** Jours réussis sur 14 pour stabiliser un objectif (Architecture §3.4). */
export const STABILIZE_SUCCESS = 12;
export const STABILIZE_WINDOW = 14;

/** Objectifs initiaux : Prière et Dhikr actifs dès le départ (SFG M1-F5), Coran et Sunna verrouillés. */
export function initialGoals(level: Level, ids: (t: GoalType) => string, now: Date, targets: { istighfar: number; quranPages: number }): Goal[] {
  const at = now.toISOString();
  return GOAL_ORDER.map((type, i) => ({
    id: ids(type),
    type,
    rank: i + 1,
    target: type === 'prayer' ? 5 : type === 'dhikr' ? targets.istighfar : type === 'quran' ? Math.max(1, targets.quranPages) : 2,
    status: type === 'prayer' || type === 'dhikr' ? 'active' : 'locked',
    stabilized_at: null,
    updated_at: at,
  }));
}

/**
 * Hiérarchie : un objectif de rang n+1 passe de `locked` à `active` seulement quand celui de rang n est stabilisé.
 * Exception initiale : Dhikr actif avec la Prière. Sunna jamais pour le Débutant (bornes M10-F5).
 */
export function applyHierarchy(goals: readonly Goal[], level: Level, now: Date): Goal[] {
  const byType = new Map(goals.map((g) => [g.type, { ...g }]));
  const at = now.toISOString();
  for (let i = 2; i < GOAL_ORDER.length; i++) {
    const g = byType.get(GOAL_ORDER[i]!);
    const prev = byType.get(GOAL_ORDER[i - 1]!);
    if (!g || !prev) continue;
    if (g.type === 'sunna' && level === 'beginner') {
      if (g.status !== 'locked') Object.assign(g, { status: 'locked', updated_at: at });
      continue;
    }
    if (g.status === 'locked' && prev.status === 'stabilized') Object.assign(g, { status: 'active', updated_at: at });
  }
  return GOAL_ORDER.map((t) => byType.get(t)).filter((g): g is Goal => !!g);
}

export interface DayEvaluation {
  day: DayKey;
  /** null = jour neutre (Pause ou Voyage), exclu des calculs. */
  success: boolean | null;
  successCount: number;
  counted: number;
  eligible: boolean;
}

/**
 * L05 — réussite du jour selon l'objectif actif.
 * Démarrage en douceur : seules les prières choisies comptent. Statuts nuls ou incohérents : ignorés (jamais de crash).
 */
export function evaluateDay(row: PrayerDayRow | null | undefined, level: Level, softStartPrayers: readonly number[], dayMode: ActiveMode = 'none', day?: DayKey): DayEvaluation {
  const d = row?.day ?? day ?? '';
  if (dayMode === 'pause' || dayMode === 'travel') return { day: d, success: null, successCount: 0, counted: 0, eligible: false };
  const statuses = Array.isArray(row?.statuses) ? row!.statuses : [];
  const counted = softStartPrayers.length > 0 && softStartPrayers.length < 5 ? softStartPrayers : [0, 1, 2, 3, 4];
  let successCount = 0;
  let pauses = 0;
  for (const i of counted) {
    const s = statuses[i];
    const valid = s === null || s === undefined || (Number.isInteger(s) && s >= 0 && s <= 5) ? s : null;
    if (valid === STATUS.PAUSE) pauses++;
    const jumuah = i === 1 && !!row?.jumuah;
    if (isSuccess(valid as never, level, jumuah && valid !== null) === 'success') successCount++;
  }
  if (pauses === counted.length) return { day: d, success: null, successCount: 0, counted: counted.length, eligible: false };
  return { day: d, success: successCount === counted.length, successCount, counted: counted.length, eligible: true };
}

/** Streak de prière : jours réussis consécutifs ; Pause / Voyage neutres ; le jour en cours ne casse pas la série. */
export function prayerStreak(evals: ReadonlyMap<DayKey, DayEvaluation>, today: DayKey): number {
  let streak = 0;
  const todayEval = evals.get(today);
  if (todayEval?.success === true) streak++;
  for (let k = 1; k < 3650; k++) {
    const e = evals.get(addDays(today, -k));
    if (!e) break;
    if (e.success === null) continue;
    if (!e.success) break;
    streak++;
  }
  return streak;
}

export type ProposalKind = 'step_up' | 'level_up' | 'lighten' | 'recovery_plan' | 'ai_suggestion';
export type Decision = 'pending' | 'accepted' | 'refused' | 'later';

export interface Proposal {
  id: string;
  kind: ProposalKind;
  payload: Record<string, unknown>;
  proposed_at: string;
  decision: Decision;
  decided_at: string | null;
  next_eligible_at: string | null;
  text_source: 'ai_pack' | 'template';
  updated_at: string;
}

export interface PracticeState {
  level: Level;
  step: number;
  softStartPrayers: number[];
}

/** Ordre d'ajout des prières en démarrage en douceur : 1 → 2 → 5 (Maghrib, puis Isha, puis les cinq). */
export const SOFT_START_SECOND = 4; // Isha
export const LEVEL_UP_RATE = 0.85;
export const LEVEL_UP_WINDOW = 21;
export const LIGHTEN_RATE = 0.5;
export const REFUSAL_DELAY_DAYS = 14;
export const ABSENCE_DAYS = 7;

const NEXT_LEVEL: Record<Level, Level | null> = { beginner: 'intermediate', intermediate: 'advanced', advanced: null };
const PREV_LEVEL: Record<Level, Level | null> = { beginner: null, intermediate: 'beginner', advanced: 'intermediate' };

export interface DetectInput {
  state: PracticeState;
  evals: ReadonlyMap<DayKey, DayEvaluation>;
  proposals: readonly Proposal[];
  today: DayKey;
  now: Date;
  lastOpenedAt: Date | null;
}

/** Une proposition du même type est-elle bloquée (refus < 14 jours, ou en attente) ? */
function blocked(kind: ProposalKind, proposals: readonly Proposal[], now: Date): boolean {
  return proposals.some(
    (p) => p.decision === 'pending' || (p.kind === kind && p.next_eligible_at !== null && Date.parse(p.next_eligible_at) > now.getTime()),
  );
}

/**
 * L05 — `detectProposals` (M5-F3, F4, F7). Toujours une PROPOSITION, jamais une imposition.
 * Priorité : plan de reprise > allègement > étape > niveau. Historique vide → rien.
 */
export function detectProposal(input: DetectInput): { kind: ProposalKind; payload: Record<string, unknown> } | null {
  const { state, evals, proposals, today, now, lastOpenedAt } = input;
  if (proposals.some((p) => p.decision === 'pending')) return null;

  // M5-F7 / M5-F4 : absence ≥ 7 jours → plan de reprise (une étape plus bas, un objectif à la fois, rien à rattraper)
  if (lastOpenedAt && (now.getTime() - lastOpenedAt.getTime()) / 86_400_000 >= ABSENCE_DAYS && !blocked('recovery_plan', proposals, now)) {
    return { kind: 'recovery_plan', payload: lightenTarget(state) };
  }

  const last14 = lastEligible(evals, today, STABILIZE_WINDOW);
  if (last14.length < STABILIZE_WINDOW) return null; // pas assez d'historique (J1)
  const ok14 = last14.filter((e) => e.success).length;

  if (ok14 / last14.length < LIGHTEN_RATE && !blocked('lighten', proposals, now) && canLighten(state)) {
    return { kind: 'lighten', payload: lightenTarget(state) };
  }

  const inSoftStart = state.softStartPrayers.length > 0 && state.softStartPrayers.length < 5;
  if (inSoftStart && ok14 >= STABILIZE_SUCCESS && !blocked('step_up', proposals, now)) {
    const next = state.softStartPrayers.length === 1 ? [...state.softStartPrayers, SOFT_START_SECOND] : [0, 1, 2, 3, 4];
    return { kind: 'step_up', payload: { softStartPrayers: [...new Set(next)].sort(), added: next.length === 5 ? 'all' : 'isha' } };
  }

  // Niveau : ≥ 85 % sur les 21 derniers jours ÉLIGIBLES (Voyage et Pause exclus)
  const next = NEXT_LEVEL[state.level];
  if (!inSoftStart && next && !blocked('level_up', proposals, now)) {
    const eligible = lastEligible(evals, today, LEVEL_UP_WINDOW);
    if (eligible.length === LEVEL_UP_WINDOW && eligible.filter((e) => e.success).length / LEVEL_UP_WINDOW >= LEVEL_UP_RATE) {
      return { kind: 'level_up', payload: { from: state.level, to: next } };
    }
  }
  return null;
}

/** Les N derniers jours ÉLIGIBLES (Voyage / Pause / jours vides exclus), en remontant au plus 120 jours. */
function lastEligible(evals: ReadonlyMap<string, DayEvaluation>, today: string, n: number): DayEvaluation[] {
  const out: DayEvaluation[] = [];
  for (let k = 1; k <= 120 && out.length < n; k++) {
    const e = evals.get(addDays(today, -k));
    if (e && e.eligible && e.success !== null) out.push(e);
  }
  return out;
}

function canLighten(s: PracticeState): boolean {
  return PREV_LEVEL[s.level] !== null || s.softStartPrayers.length !== 1;
}

function lightenTarget(s: PracticeState): Record<string, unknown> {
  const prev = PREV_LEVEL[s.level];
  if (prev) return { level: prev };
  // Débutant : revenir à l'étape précédente du démarrage en douceur
  const steps = [[3], [3, SOFT_START_SECOND]];
  const cur = s.softStartPrayers.length === 0 ? 5 : s.softStartPrayers.length;
  const target = cur >= 5 ? steps[1]! : steps[0]!;
  return { softStartPrayers: target };
}

/** Décision sur une proposition : seule `accepted` modifie l'état ; un refus fixe +14 jours ; « plus tard » +1 jour. */
export function decide(p: Proposal, choice: 'accepted' | 'refused' | 'later', state: PracticeState, now: Date): { proposal: Proposal; state: PracticeState; levelChanged: boolean } {
  const at = now.toISOString();
  const delay = choice === 'refused' ? REFUSAL_DELAY_DAYS : choice === 'later' ? 1 : 0;
  const proposal: Proposal = {
    ...p,
    decision: choice,
    decided_at: at,
    next_eligible_at: delay ? new Date(now.getTime() + delay * 86_400_000).toISOString() : null,
    updated_at: at,
  };
  if (choice !== 'accepted') return { proposal, state, levelChanged: false };
  const next = { ...state };
  const payload = p.payload as { level?: Level; to?: Level; softStartPrayers?: number[] };
  if (p.kind === 'level_up' && payload.to) {
    next.level = boundLevel(payload.to);
    next.step = 1;
  } else if ((p.kind === 'lighten' || p.kind === 'recovery_plan') && payload.level) {
    next.level = payload.level;
    next.step = 1;
  }
  if (payload.softStartPrayers) next.softStartPrayers = payload.softStartPrayers.length >= 5 ? [] : [...payload.softStartPrayers];
  if (p.kind === 'step_up') next.step = state.step + 1;
  return { proposal, state: next, levelChanged: next.level !== state.level };
}

/** M10-F5 — rien au-delà du profil Avancé. */
export function boundLevel(l: Level): Level {
  return l === 'beginner' || l === 'intermediate' || l === 'advanced' ? l : 'advanced';
}

/** L06 — liste blanche et bornes des suggestions IA (M14-F5). */
export type SuggestionKind = 'move_reminder' | 'add_dhikr_moment' | 'shaf_witr' | 'tahajjud' | 'voluntary_fast' | 'quran_pages';
export function checkSuggestion(s: { kind: string; minutes?: number; pages?: number }, level: Level): boolean {
  const allowed: Record<Level, SuggestionKind[]> = {
    beginner: ['move_reminder', 'add_dhikr_moment'],
    intermediate: ['move_reminder', 'add_dhikr_moment', 'quran_pages', 'voluntary_fast'],
    advanced: ['move_reminder', 'add_dhikr_moment', 'quran_pages', 'voluntary_fast', 'shaf_witr'],
  };
  if (!(allowed[level] as string[]).includes(s.kind)) return false; // Tahajjud jamais proposé (au-delà de l'Avancé)
  if (s.kind === 'move_reminder' && (s.minutes === undefined || Math.abs(s.minutes) > 30)) return false;
  if (s.kind === 'quran_pages' && (s.pages === undefined || s.pages < 1 || s.pages > (level === 'advanced' ? 4 : 2))) return false;
  return true;
}

/** M12-F1 / M12-F3 : jamais de paywall sur Prière, Coran ni Mes défis. */
export type Screen = 'home' | 'prayers' | 'qibla' | 'quran' | 'struggles' | 'goals' | 'stats' | 'tasbih' | 'profile' | 'assistant';
const PAYWALL_FORBIDDEN: ReadonlySet<Screen> = new Set(['prayers', 'qibla', 'quran', 'struggles']);
export function canShowPaywall(screen: Screen): boolean {
  return !PAYWALL_FORBIDDEN.has(screen);
}

/** Statistiques gratuites : 30 derniers jours (M3-F4, M5-F8). */
export const FREE_HISTORY_DAYS = 30;

/** Taux de réussite par prière sur 30 jours (S19), sans classement. */
export function prayerRates(rows: readonly PrayerDayRow[], today: DayKey, level: Level): Record<string, number> {
  const recent = rows.filter((r) => {
    const age = diffDays(r.day, today);
    return age >= 0 && age < FREE_HISTORY_DAYS;
  });
  const names = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const out: Record<string, number> = {};
  names.forEach((n, i) => {
    let ok = 0;
    let tot = 0;
    for (const r of recent) {
      const o = isSuccess(r.statuses[i] ?? null, level, i === 1 && r.jumuah);
      if (o === 'neutral' || o === 'unknown') continue;
      tot++;
      if (o === 'success') ok++;
    }
    out[n] = tot ? Math.round((ok / tot) * 100) : 0;
  });
  return out;
}

/** Stabilisation d'un objectif : ≥ 12 jours réussis sur les 14 derniers. */
export function isStabilized(successByDay: ReadonlyMap<DayKey, boolean>, today: DayKey): boolean {
  let ok = 0;
  for (let i = 1; i <= STABILIZE_WINDOW; i++) if (successByDay.get(addDays(today, -i))) ok++;
  return ok >= STABILIZE_SUCCESS;
}
