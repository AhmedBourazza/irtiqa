import type {
  InitialObjectives,
  Level,
  ProfileAssignment,
  QuestionnaireAnswers,
} from '../types';

/**
 * Objectifs de base par niveau (SFG §4 et M1-F5).
 * Plafonds : rien au-delà du profil Avancé (M10-F5).
 */
const BASE_OBJECTIVES: Record<Level, InitialObjectives> = {
  beginner: {
    prayer: 'in_time',
    noTwoMissedInARow: false,
    istighfarPerDay: 10,
    quranPagesPerDay: 0,
    shafWitr: false,
  },
  intermediate: {
    prayer: 'start_of_time',
    noTwoMissedInARow: true,
    istighfarPerDay: 33,
    quranPagesPerDay: 2,
    shafWitr: false,
  },
  advanced: {
    prayer: 'start_of_time',
    noTwoMissedInARow: true,
    istighfarPerDay: 100,
    quranPagesPerDay: 4,
    shafWitr: true,
  },
};

/**
 * Niveau selon les règles de scoring M1-F2 (Q07) :
 * - Q1 = 0 ou 1–2 → Débutant
 * - Q1 = 3–4 → Intermédiaire
 * - Q1 = 5 et Q2 = rarement / parfois → Intermédiaire
 * - Q1 = 5 et Q2 = presque toujours → Avancé
 */
export function levelFromAnswers(q1: QuestionnaireAnswers['q1'], q2: QuestionnaireAnswers['q2']): Level {
  switch (q1) {
    case '0':
    case '1-2':
      return 'beginner';
    case '3-4':
      return 'intermediate';
    case '5':
      return q2 === 'almost_always' ? 'advanced' : 'intermediate';
  }
}

/**
 * Objectifs d'un niveau, ajustés par les questions 3 (sunna) et 4 (Coran).
 * Les questions 3 à 5 ajustent les objectifs, jamais le niveau (M1-F2).
 * Valeurs d'ajustement PROVISOIRES « à valider 🔍 » (R-4) :
 * - Q4 Coran = jamais → objectif Coran divisé par 2 (min 1 si le niveau en prévoit un).
 * - Q3 sunna = jamais → Shaf' et Witr non activés d'emblée (proposés plus tard par M5).
 * - Q5 dhikr : l'objectif istighfar reste celui du niveau (bornes de la SFG §4).
 */
export function objectivesFor(level: Level, answers?: Pick<QuestionnaireAnswers, 'q3' | 'q4'>): InitialObjectives {
  const base = { ...BASE_OBJECTIVES[level] };
  if (!answers) return base;
  if (answers.q4 === 'never' && base.quranPagesPerDay > 0) {
    base.quranPagesPerDay = Math.max(1, Math.floor(base.quranPagesPerDay / 2));
  }
  if (answers.q3 === 'never' && base.shafWitr) {
    base.shafWitr = false;
  }
  return base;
}

/** L04 — `core/rules.scoreQuestionnaire(answers)` : niveau initial et objectifs (M1-F2, M1-F5). */
export function scoreQuestionnaire(answers: QuestionnaireAnswers): ProfileAssignment {
  const level = levelFromAnswers(answers.q1, answers.q2);
  return {
    level,
    objectives: objectivesFor(level, answers),
    softStartProposed: answers.q1 === '0',
  };
}
