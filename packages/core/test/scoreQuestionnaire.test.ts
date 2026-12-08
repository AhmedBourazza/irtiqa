import { describe, expect, it } from 'vitest';
import {
  FREQUENCY,
  PRAYERS_PER_DAY,
  PUNCTUALITY,
  levelFromAnswers,
  objectivesFor,
  scoreQuestionnaire,
  type Level,
  type PrayersPerDay,
  type Punctuality,
} from '../src';

/** Table de vérité complète M1-F2 : 4 réponses Q1 × 3 réponses Q2 = 12 cas. */
const TRUTH_TABLE: Array<[PrayersPerDay, Punctuality, Level]> = [
  ['0', 'rarely', 'beginner'],
  ['0', 'sometimes', 'beginner'],
  ['0', 'almost_always', 'beginner'],
  ['1-2', 'rarely', 'beginner'],
  ['1-2', 'sometimes', 'beginner'],
  ['1-2', 'almost_always', 'beginner'],
  ['3-4', 'rarely', 'intermediate'],
  ['3-4', 'sometimes', 'intermediate'],
  ['3-4', 'almost_always', 'intermediate'],
  ['5', 'rarely', 'intermediate'],
  ['5', 'sometimes', 'intermediate'],
  ['5', 'almost_always', 'advanced'],
];

describe('scoreQuestionnaire — table de vérité Q1 × Q2 (M1-F2)', () => {
  it('couvre les 12 combinaisons', () => {
    expect(TRUTH_TABLE).toHaveLength(PRAYERS_PER_DAY.length * PUNCTUALITY.length);
  });

  it.each(TRUTH_TABLE)('Q1=%s, Q2=%s → %s', (q1, q2, expected) => {
    expect(levelFromAnswers(q1, q2)).toBe(expected);
    // Q3 à Q5 n'influencent jamais le niveau
    for (const f of FREQUENCY) {
      expect(scoreQuestionnaire({ q1, q2, q3: f, q4: f, q5: f }).level).toBe(expected);
    }
  });
});

describe('objectifs initiaux (M1-F5)', () => {
  it('Débutant (cas 1.5) : 5 prières dans leur temps, 10 istighfar, démarrage en douceur si 0 prière', () => {
    const r = scoreQuestionnaire({ q1: '0', q2: 'rarely', q3: 'never', q4: 'never', q5: 'never' });
    expect(r.level).toBe('beginner');
    expect(r.objectives).toEqual({
      prayer: 'in_time',
      noTwoMissedInARow: false,
      istighfarPerDay: 10,
      quranPagesPerDay: 0,
      shafWitr: false,
    });
    expect(r.softStartProposed).toBe(true);
  });

  it('pas de démarrage en douceur si au moins 1 prière', () => {
    expect(scoreQuestionnaire({ q1: '1-2', q2: 'rarely', q3: 'often', q4: 'often', q5: 'often' }).softStartProposed).toBe(false);
  });

  it('Intermédiaire (cas 1.6) : début du temps, pas deux manquées, 33 istighfar', () => {
    const r = scoreQuestionnaire({ q1: '5', q2: 'sometimes', q3: 'sometimes', q4: 'sometimes', q5: 'sometimes' });
    expect(r.level).toBe('intermediate');
    expect(r.objectives).toMatchObject({ prayer: 'start_of_time', noTwoMissedInARow: true, istighfarPerDay: 33, quranPagesPerDay: 2, shafWitr: false });
  });

  it('Avancé (cas 1.7) : + Shaf\' et Witr, 100 istighfar', () => {
    const r = scoreQuestionnaire({ q1: '5', q2: 'almost_always', q3: 'often', q4: 'often', q5: 'often' });
    expect(r.level).toBe('advanced');
    expect(r.objectives).toMatchObject({ prayer: 'start_of_time', istighfarPerDay: 100, quranPagesPerDay: 4, shafWitr: true });
  });

  it('Q4 Coran = jamais réduit l\'objectif Coran sans descendre sous 1', () => {
    expect(objectivesFor('advanced', { q3: 'often', q4: 'never' }).quranPagesPerDay).toBe(2);
    expect(objectivesFor('intermediate', { q3: 'often', q4: 'never' }).quranPagesPerDay).toBe(1);
    expect(objectivesFor('beginner', { q3: 'often', q4: 'never' }).quranPagesPerDay).toBe(0);
  });

  it('Q3 sunna = jamais : Shaf\' et Witr non activés d\'emblée', () => {
    expect(objectivesFor('advanced', { q3: 'never', q4: 'often' }).shafWitr).toBe(false);
  });

  it('objectifs sans réponses = base du niveau, jamais de sunna pour le Débutant (M10-F5)', () => {
    expect(objectivesFor('beginner').shafWitr).toBe(false);
    expect(objectivesFor('advanced').shafWitr).toBe(true);
  });

  it('renvoie une copie (pas de mutation de la table de base)', () => {
    const a = objectivesFor('advanced');
    a.istighfarPerDay = 1;
    expect(objectivesFor('advanced').istighfarPerDay).toBe(100);
  });
});
