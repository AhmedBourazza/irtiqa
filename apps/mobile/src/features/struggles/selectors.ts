/**
 * Seules informations de « Mes défis » exposées au reste de l'app :
 * - un booléen (rappel neutre M4-F5) ;
 * - pour l'accueil, une « mission du jour » minimale par défi actif (aucun texte saisi, aucun historique).
 *   Si Mes défis est verrouillé par un code, rien d'autre que « défi perso » n'est exposé.
 */
import { cleanOn, dayKey, programStatus, type StruggleType } from '@irtiqa/core';
import { hasActiveStruggle, occurrenceDays, programOf, streakOf, useM4 } from './store';
import { now } from '../../lib/time';

export const m4HasActiveStruggle = (): boolean => hasActiveStruggle();

export interface HomeMission {
  id: string;
  type: StruggleType;
  /** Verrouillé par un code : l'accueil n'affiche qu'un libellé neutre. */
  locked: boolean;
  direct: boolean;
  cleanToday: boolean;
  streak: number;
  /** Réduction en cours : reste autorisé cette semaine (null = objectif zéro). */
  left: number | null;
}

export function homeMissions(): HomeMission[] {
  const st = useM4.getState();
  const locked = !!st.lock.pinHash;
  const today = dayKey(now());
  return st.struggles
    .filter((s) => s.active && (s.type === 'masturbation_porn' || s.type === 'free' || s.type === 'anger'))
    .map((s) => {
      const occ = occurrenceDays(s.id);
      const p = programOf(s.id);
      const status = p ? programStatus(p, occ, today) : null;
      return {
        id: s.id,
        type: s.type,
        locked,
        direct: !locked && p?.label_mode === 'direct',
        cleanToday: cleanOn(occ, today),
        streak: locked ? 0 : streakOf(s),
        left: status && !status.final ? status.left : null,
      };
    });
}

/** Abonnement React pour l'accueil (re-rendu quand Mes défis change). */
export function useM4Version(): void {
  useM4((s) => s.struggles);
  useM4((s) => s.relapses);
  useM4((s) => s.programs);
  useM4((s) => s.lock.pinHash);
}
