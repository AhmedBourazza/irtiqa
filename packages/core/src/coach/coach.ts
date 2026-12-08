/**
 * « Coach » bienveillant : un message court qui aide à construire l'habitude de la prière.
 * Ton grand frère / grande sœur, jamais de culpabilisation (charte éditoriale, lint éditorial).
 * - Personne qui prie peu ou pas : rappeler que la prière est la base (le minimum obligatoire),
 *   qu'au début on se force un peu, puis qu'on le sent ; l'objectif est l'habitude.
 * - Journée d'hier difficile : on recommence, sans reproche.
 * - Progrès : encourager (première prière du jour, série en cours).
 */
import type { Level, PrayersPerDay } from '../types';

export type CoachKey = 'basics' | 'startOne' | 'restart' | 'firstToday' | 'habit' | 'allDone';

export interface CoachInput {
  level: Level;
  /** Réponse Q1 du questionnaire (prières par jour au départ), si connue. */
  q1: PrayersPerDay | null;
  doneToday: number;
  totalToday: number;
  /** Prières faites hier ; null si l'app n'était pas encore utilisée hier. */
  doneYesterday: number | null;
  /** Jours d'affilée avec l'objectif prière atteint. */
  streak: number;
  /** Une prière est-elle ouverte en ce moment (créneau commencé, non validée) ? */
  openNow: boolean;
}

export interface CoachMessage {
  key: CoachKey;
  n?: number;
}

/** Profil « je prie peu ou pas encore » : niveau débutant ou 0 à 2 prières par jour au départ. */
export function isBuildingHabit(level: Level, q1: PrayersPerDay | null): boolean {
  return level === 'beginner' || q1 === '0' || q1 === '1-2';
}

export function coachMessage(i: CoachInput): CoachMessage | null {
  const building = isBuildingHabit(i.level, i.q1);
  if (i.totalToday > 0 && i.doneToday >= i.totalToday) return { key: 'allDone' };
  if (building && i.streak >= 3) return { key: 'habit', n: i.streak };
  if (i.doneToday >= 1) return building ? { key: 'firstToday' } : null;
  if (i.doneYesterday === 0) return { key: 'restart' };
  if (building) return i.openNow ? { key: 'startOne' } : { key: 'basics' };
  return null;
}
