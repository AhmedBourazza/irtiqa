/** Niveaux de pratique (SFG §4). */
export type Level = 'beginner' | 'intermediate' | 'advanced';

export const LEVELS: readonly Level[] = ['beginner', 'intermediate', 'advanced'] as const;

/** Q1 — prières par jour en général. */
export type PrayersPerDay = '0' | '1-2' | '3-4' | '5';
/** Q2 — à l'heure ? */
export type Punctuality = 'rarely' | 'sometimes' | 'almost_always';
/** Q3 à Q5 — sunna, Coran, dhikr. */
export type Frequency = 'never' | 'sometimes' | 'often';

export const PRAYERS_PER_DAY: readonly PrayersPerDay[] = ['0', '1-2', '3-4', '5'] as const;
export const PUNCTUALITY: readonly Punctuality[] = ['rarely', 'sometimes', 'almost_always'] as const;
export const FREQUENCY: readonly Frequency[] = ['never', 'sometimes', 'often'] as const;

/** Réponses au questionnaire de niveau M1-F2 (5 questions, Q07). */
export interface QuestionnaireAnswers {
  q1: PrayersPerDay;
  q2: Punctuality;
  q3: Frequency;
  q4: Frequency;
  q5: Frequency;
}

export type PrayerTarget = 'in_time' | 'start_of_time';

/** Objectifs initiaux attribués (M1-F5). */
export interface InitialObjectives {
  /** Débutant : dans leur temps ; Intermédiaire et Avancé : au début du temps. */
  prayer: PrayerTarget;
  /** Intermédiaire et Avancé : pas deux prières manquées d'affilée. */
  noTwoMissedInARow: boolean;
  istighfarPerDay: number;
  /** Objectif Coran (V1, Phase 6) : 0 = pas encore d'objectif Coran. */
  quranPagesPerDay: number;
  /** Avancé : Shaf' et Witr après Isha. Jamais proposé au Débutant (M10-F5). */
  shafWitr: boolean;
}

export interface ProfileAssignment {
  level: Level;
  objectives: InitialObjectives;
  /** M1-F5 : démarrage en douceur proposé si « 0 prière » (règle appliquée en Phase 2). */
  softStartProposed: boolean;
}

export type LevelChangeSource = 'questionnaire' | 'manual' | 'proposal';

export interface LevelHistoryEntry {
  level: Level;
  at: string;
  source: LevelChangeSource;
}
