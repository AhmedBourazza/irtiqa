import { addDays, diffDays, type DayKey } from '../time/days';

/**
 * MOD-07 — Programme « Rester clean » (masturbation / pornographie). Domaine pur, données locales.
 *
 * Principes retenus (approches comportementales étudiées : TCC, ACT, prévention de la rechute) :
 * - contrôle de l'environnement (désabonnements, filtres, téléphone hors de la chambre) ;
 * - plans « si… alors… » (intentions de mise en œuvre) et « surf de l'envie » (l'envie monte puis redescend) ;
 * - remplacement par d'autres activités, soutien d'une personne de confiance ;
 * - aucune culpabilisation : un écart n'efface pas les progrès.
 *
 * Deux plans : `stepdown` (réduction par paliers, jusqu'à zéro) ou `stop` (arrêt direct, compteur de jours).
 */
export type ProgramPlan = 'stepdown' | 'stop';
export type LabelMode = 'discreet' | 'direct';

export interface Program {
  struggle_id: string;
  plan: ProgramPlan;
  /** Fréquence de départ déclarée, par semaine. */
  baseline_per_week: number;
  started_at: DayKey;
  tasks_done: string[];
  /** Envies surmontées grâce au bouton SOS. */
  wins: number;
  label_mode: LabelMode;
}

/** Semaines consécutives dans la limite nécessaires pour passer au palier suivant. */
export const WEEKS_TO_ADVANCE = 2;

/** Paliers hebdomadaires (maximum autorisé par semaine), toujours terminés par 0. */
export function stepCaps(plan: ProgramPlan, baseline: number): number[] {
  if (plan === 'stop' || baseline <= 0) return [0];
  if (baseline >= 7) return [4, 2, 1, 0];
  if (baseline >= 3) return [2, 1, 0];
  return [1, 0];
}

export interface ProgramStatus {
  /** Indice du palier courant dans `caps`. */
  phase: number;
  caps: number[];
  /** Maximum de la semaine en cours. */
  cap: number;
  /** Occurrences dans la semaine en cours. */
  used: number;
  /** Ce qui reste dans la limite de la semaine (jamais négatif). */
  left: number;
  /** La semaine en cours est dans la limite. */
  onTrack: boolean;
  /** Semaines réussies d'affilée au palier courant. */
  okWeeks: number;
  /** Début (inclus) de la semaine en cours. */
  weekStart: DayKey;
  /** Dernier palier (zéro) atteint. */
  final: boolean;
}

/**
 * État du programme. `occurrences` = jours locaux des écarts déclarés (non annulés).
 * Les semaines sont des blocs de 7 jours depuis `started_at`. Après WEEKS_TO_ADVANCE semaines
 * terminées dans la limite, on passe au palier suivant ; une semaine au-dessus remet le compte à zéro
 * (on reste au même palier, on ne recule jamais).
 */
export function programStatus(p: Program, occurrences: readonly DayKey[], today: DayKey): ProgramStatus {
  const caps = stepCaps(p.plan, p.baseline_per_week);
  const elapsed = Math.max(0, diffDays(p.started_at, today));
  const currentWeek = Math.floor(elapsed / 7);
  const countIn = (from: DayKey) => {
    const to = addDays(from, 6);
    return occurrences.filter((d) => d >= from && d <= to).length;
  };
  let phase = 0;
  let okWeeks = 0;
  for (let w = 0; w < currentWeek; w++) {
    const used = countIn(addDays(p.started_at, w * 7));
    if (used <= caps[phase]!) {
      okWeeks++;
      if (okWeeks >= WEEKS_TO_ADVANCE && phase < caps.length - 1) {
        phase++;
        okWeeks = 0;
      }
    } else okWeeks = 0;
  }
  const weekStart = addDays(p.started_at, currentWeek * 7);
  const cap = caps[phase]!;
  const used = countIn(weekStart);
  return { phase, caps, cap, used, left: Math.max(0, cap - used), onTrack: used <= cap, okWeeks, weekStart, final: cap === 0 };
}

/** Tâches du programme, par étape (l'ordre compte). */
export const PROGRAM_STEPS = [
  { id: 'environment', tasks: ['unfollow', 'feed', 'block', 'code', 'night'] },
  { id: 'triggers', tasks: ['triggers', 'ifthen', 'sos'] },
  { id: 'replace', tasks: ['sport', 'friend', 'fast', 'prayer'] },
] as const;

export type ProgramTask = (typeof PROGRAM_STEPS)[number]['tasks'][number];
export const PROGRAM_TASKS: readonly ProgramTask[] = PROGRAM_STEPS.flatMap((s) => [...s.tasks]);

/** Prochaine tâche à faire (dans l'ordre), ou null si tout est fait. */
export function nextTask(p: Pick<Program, 'tasks_done'>): ProgramTask | null {
  return PROGRAM_TASKS.find((t) => !p.tasks_done.includes(t)) ?? null;
}

export function toggleTask(p: Program, task: ProgramTask): Program {
  const done = p.tasks_done.includes(task) ? p.tasks_done.filter((t) => t !== task) : [...p.tasks_done, task];
  return { ...p, tasks_done: done };
}

/** Le jour est « clean » s'il n'y a eu aucun écart ce jour-là. */
export const cleanOn = (occurrences: readonly DayKey[], day: DayKey): boolean => !occurrences.includes(day);
