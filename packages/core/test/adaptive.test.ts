import { describe, expect, it } from 'vitest';
import {
  addDays,
  applyHierarchy,
  boundLevel,
  canShowPaywall,
  checkSuggestion,
  decide,
  detectProposal,
  evaluateDay,
  initialGoals,
  isStabilized,
  prayerRates,
  prayerStreak,
  type DayEvaluation,
  type Level,
  type PracticeState,
  type PrayerDayRow,
  type Proposal,
} from '../src';

const TODAY = '2026-12-08';
const NOW = new Date('2026-12-08T12:00:00Z');
const row = (day: string, statuses: (number | null)[], jumuah = false): PrayerDayRow => ({
  day, statuses: statuses as PrayerDayRow['statuses'], validated_at: [null, null, null, null, null], jumuah, shaf_witr: null, updated_at: NOW.toISOString(),
});

/** Générateur d'historiques fictifs (cf. tools/mock) : `pattern(i)` → jour réussi ou non, i = jours avant aujourd'hui. */
function history(n: number, pattern: (i: number) => boolean | 'travel' | 'pause', level: Level = 'beginner', soft: number[] = []): Map<string, DayEvaluation> {
  const m = new Map<string, DayEvaluation>();
  for (let i = 1; i <= n; i++) {
    const day = addDays(TODAY, -i);
    const p = pattern(i);
    if (p === 'travel' || p === 'pause') m.set(day, evaluateDay(row(day, [3, 3, 3, 3, 3]), level, soft, p));
    else m.set(day, evaluateDay(row(day, p ? [3, 3, 3, 3, 3] : [3, 0, 3, 0, 0]), level, soft));
  }
  return m;
}
const st = (level: Level, soft: number[] = []): PracticeState => ({ level, step: 1, softStartPrayers: soft });
const prop = (kind: Proposal['kind'], decision: Proposal['decision'], next: string | null = null): Proposal => ({
  id: 'p', kind, payload: {}, proposed_at: NOW.toISOString(), decision, decided_at: null, next_eligible_at: next, text_source: 'template', updated_at: NOW.toISOString(),
});
const detect = (evals: Map<string, DayEvaluation>, state: PracticeState, proposals: Proposal[] = [], lastOpenedAt: Date | null = NOW, now = NOW, today = TODAY) =>
  detectProposal({ state, evals, proposals, today, now, lastOpenedAt });

describe('evaluateDay', () => {
  it('réussite selon le niveau, démarrage en douceur, Pause / Voyage neutres, données incohérentes ignorées', () => {
    expect(evaluateDay(row(TODAY, [2, 2, 2, 2, 2]), 'beginner', []).success).toBe(true);
    expect(evaluateDay(row(TODAY, [2, 2, 2, 2, 2]), 'intermediate', []).success).toBe(false);
    expect(evaluateDay(row(TODAY, [0, 0, 0, 3, 0]), 'beginner', [3]).success).toBe(true);
    expect(evaluateDay(row(TODAY, [3, 3, 3, 3, 3]), 'beginner', [], 'pause').success).toBeNull();
    expect(evaluateDay(row(TODAY, [5, 5, 5, 5, 5]), 'beginner', []).eligible).toBe(false);
    expect(evaluateDay(row(TODAY, [3, 1, 3, 3, 3], true), 'intermediate', []).success).toBe(true); // Jumu'ah
    expect(() => evaluateDay({ day: TODAY, statuses: [99, 'x', null] } as unknown as PrayerDayRow, 'beginner', [])).not.toThrow();
    expect(evaluateDay(null, 'beginner', [], 'none', TODAY).success).toBe(false);
  });
});

describe('M5-F3 progression', () => {
  it('cas 4.1 : 13/14 en démarrage en douceur → « On ajoute Isha ? »', () => {
    const p = detect(history(14, (i) => i !== 5, 'beginner', [3]), st('beginner', [3]));
    expect(p).toEqual({ kind: 'step_up', payload: { softStartPrayers: [3, 4], added: 'isha' } });
  });
  it('12/14 → proposition ; 11/14 → aucune', () => {
    expect(detect(history(14, (i) => i > 2, 'beginner', [3]), st('beginner', [3]))?.kind).toBe('step_up');
    expect(detect(history(14, (i) => i > 3, 'beginner', [3]), st('beginner', [3]))).toBeNull();
  });
  it('étape 2 → les 5 prières', () => {
    expect(detect(history(14, () => true, 'beginner', [3, 4]), st('beginner', [3, 4]))?.payload).toMatchObject({ softStartPrayers: [0, 1, 2, 3, 4] });
  });
  it('cas 4.3 : 90 % sur 21 jours → proposition de niveau, rien n\'est appliqué sans « Oui »', () => {
    const evals = history(21, (i) => i % 10 !== 0, 'beginner');
    const p = detect(evals, st('beginner'));
    expect(p).toEqual({ kind: 'level_up', payload: { from: 'beginner', to: 'intermediate' } });
  });
  it('85 % sur 21 jours éligibles avec 3 jours de Voyage exclus', () => {
    // 24 jours : 3 de voyage, 21 éligibles dont 18 réussis (85,7 %)
    const evals = history(24, (i) => (i <= 3 ? 'travel' : i === 5 || i === 9 || i === 13 ? false : true), 'beginner');
    expect(detect(evals, st('beginner'))?.kind).toBe('level_up');
  });
  it('84 % → pas de proposition de niveau ; jamais au-delà d\'Avancé', () => {
    const evals = history(21, (i) => ![2, 5, 8, 11].includes(i), 'beginner');
    expect(detect(evals, st('beginner'))).toBeNull();
    expect(detect(history(30, () => true, 'advanced'), st('advanced'))).toBeNull();
  });
  it('historique vide (J1) → aucun calcul', () => {
    expect(detect(new Map(), st('beginner'))).toBeNull();
    expect(detect(history(13, () => true), st('beginner', [3]))).toBeNull();
  });
  it('refus → pas de nouvelle proposition avant J+14 (cas 4.2)', () => {
    const evals = history(14, () => true, 'beginner', [3]);
    const p = prop('step_up', 'pending');
    const refused = decide(p, 'refused', st('beginner', [3]), NOW).proposal;
    expect(refused.next_eligible_at).toBe(new Date(NOW.getTime() + 14 * 86_400_000).toISOString());
    const at13 = new Date(NOW.getTime() + 13 * 86_400_000);
    const at14 = new Date(NOW.getTime() + 14 * 86_400_000 + 1);
    expect(detect(evals, st('beginner', [3]), [refused], at13, at13)).toBeNull();
    expect(detect(evals, st('beginner', [3]), [refused], at14, at14)?.kind).toBe('step_up');
    expect(detect(evals, st('beginner', [3]), [prop('level_up', 'pending')])).toBeNull();
  });
});

describe('M5-F4 régression bienveillante et M5-F7 plan de reprise', () => {
  it('cas 4.4 : 40 % sur 14 jours → allègement', () => {
    const p = detect(history(14, (i) => i % 5 < 2, 'intermediate'), st('intermediate'));
    expect(p).toEqual({ kind: 'lighten', payload: { level: 'beginner' } });
  });
  it('Débutant à 5 prières qui décroche → retour au démarrage en douceur', () => {
    expect(detect(history(14, () => false), st('beginner'))?.payload).toEqual({ softStartPrayers: [3, 4] });
    expect(detect(history(14, () => false, 'beginner', [3]), st('beginner', [3]))).toBeNull();
  });
  it('cas 4.5 : 8 jours sans ouverture → plan de reprise une étape plus bas', () => {
    const p = detect(history(14, () => true), st('advanced'), [], new Date(NOW.getTime() - 8 * 86_400_000));
    expect(p).toEqual({ kind: 'recovery_plan', payload: { level: 'intermediate' } });
  });
});

describe('décision : seule l\'acceptation modifie l\'état', () => {
  it('acceptation de niveau → LevelChanged ; « plus tard » → +1 jour, rien de modifié', () => {
    const p = { ...prop('level_up', 'pending'), payload: { from: 'beginner', to: 'intermediate' } };
    const a = decide(p, 'accepted', st('beginner'), NOW);
    expect(a.state.level).toBe('intermediate');
    expect(a.levelChanged).toBe(true);
    const l = decide(p, 'later', st('beginner'), NOW);
    expect(l.state).toEqual(st('beginner'));
    expect(l.proposal.next_eligible_at).toBe(new Date(NOW.getTime() + 86_400_000).toISOString());
  });
  it('étape acceptée → prières du démarrage en douceur ; 5 prières → fin du démarrage en douceur', () => {
    const s1 = decide({ ...prop('step_up', 'pending'), payload: { softStartPrayers: [3, 4] } }, 'accepted', st('beginner', [3]), NOW).state;
    expect(s1.softStartPrayers).toEqual([3, 4]);
    expect(s1.step).toBe(2);
    const s2 = decide({ ...prop('step_up', 'pending'), payload: { softStartPrayers: [0, 1, 2, 3, 4] } }, 'accepted', s1, NOW).state;
    expect(s2.softStartPrayers).toEqual([]);
    const s3 = decide({ ...prop('lighten', 'pending'), payload: { level: 'beginner' } }, 'accepted', st('intermediate'), NOW);
    expect(s3.state.level).toBe('beginner');
  });
  it('propriété : 1 000 historiques aléatoires, aucune modification sans acceptation', () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const levels: Level[] = ['beginner', 'intermediate', 'advanced'];
    for (let k = 0; k < 1000; k++) {
      const level = levels[Math.floor(rnd() * 3)]!;
      const soft = level === 'beginner' && rnd() < 0.5 ? [3] : [];
      const state = st(level, soft);
      const rate = rnd();
      const evals = history(Math.floor(rnd() * 40), () => (rnd() < 0.1 ? 'travel' : rnd() < rate), level, soft);
      const found = detect(evals, state, [], rnd() < 0.1 ? new Date(NOW.getTime() - 9 * 86_400_000) : NOW);
      if (!found) continue;
      const p = { ...prop(found.kind, 'pending'), payload: found.payload };
      for (const choice of ['refused', 'later'] as const) expect(decide(p, choice, state, NOW).state).toBe(state);
      expect(boundLevel(decide(p, 'accepted', state, NOW).state.level)).toBeTruthy();
    }
  });
});

describe('streak de prière (cas 4.7)', () => {
  it('6 jours réussis → 6 ; Pause neutre ; échec casse la série', () => {
    expect(prayerStreak(history(6, () => true), TODAY)).toBe(6);
    expect(prayerStreak(history(8, (i) => (i === 3 ? 'pause' : i <= 6)), TODAY)).toBe(5);
    const withToday = history(3, () => true);
    withToday.set(TODAY, evaluateDay(row(TODAY, [3, 3, 3, 3, 3]), 'beginner', []));
    expect(prayerStreak(withToday, TODAY)).toBe(4);
    expect(prayerStreak(history(3, (i) => i !== 1), TODAY)).toBe(0);
  });
});

describe('M5-F1 hiérarchie et M10-F5 bornes', () => {
  const ids = (t: string) => `g-${t}`;
  it('cas 4.6 : Prière et Dhikr actifs, Coran et Sunna verrouillés', () => {
    const g = initialGoals('beginner', ids, NOW, { istighfar: 10, quranPages: 0 });
    expect(g.map((x) => `${x.rank}.${x.type}:${x.status}`)).toEqual(['1.prayer:active', '2.dhikr:active', '3.quran:locked', '4.sunna:locked']);
    expect(g[1]!.target).toBe(10);
    expect(g[2]!.target).toBe(1);
  });
  it('Coran déverrouillé seulement après la stabilisation du dhikr ; Sunna jamais pour le Débutant', () => {
    let g = initialGoals('intermediate', ids, NOW, { istighfar: 33, quranPages: 2 });
    expect(applyHierarchy(g, 'intermediate', NOW)[2]!.status).toBe('locked');
    g = g.map((x) => (x.type === 'dhikr' ? { ...x, status: 'stabilized' } : x));
    g = applyHierarchy(g, 'intermediate', NOW);
    expect(g[2]!.status).toBe('active');
    g = g.map((x) => (x.type === 'quran' ? { ...x, status: 'stabilized' } : x));
    expect(applyHierarchy(g, 'intermediate', NOW)[3]!.status).toBe('active');
    expect(applyHierarchy(g.map((x) => (x.type === 'sunna' ? { ...x, status: 'active' } : x)), 'beginner', NOW)[3]!.status).toBe('locked');
  });
  it('stabilisation : ≥ 12 jours réussis sur 14', () => {
    const m = new Map<string, boolean>();
    for (let i = 1; i <= 14; i++) m.set(addDays(TODAY, -i), i > 2);
    expect(isStabilized(m, TODAY)).toBe(true);
    m.set(addDays(TODAY, -3), false);
    expect(isStabilized(m, TODAY)).toBe(false);
  });
  it('checkSuggestion : Tahajjud refusé à tous, Shaf\'/Witr refusé au Débutant, bornes', () => {
    expect(checkSuggestion({ kind: 'tahajjud' }, 'advanced')).toBe(false);
    expect(checkSuggestion({ kind: 'shaf_witr' }, 'beginner')).toBe(false);
    expect(checkSuggestion({ kind: 'shaf_witr' }, 'advanced')).toBe(true);
    expect(checkSuggestion({ kind: 'move_reminder', minutes: 10 }, 'beginner')).toBe(true);
    expect(checkSuggestion({ kind: 'move_reminder', minutes: 45 }, 'beginner')).toBe(false);
    expect(checkSuggestion({ kind: 'quran_pages', pages: 3 }, 'intermediate')).toBe(false);
    expect(checkSuggestion({ kind: 'quran_pages', pages: 4 }, 'advanced')).toBe(true);
    expect(boundLevel('expert' as Level)).toBe('advanced');
  });
  it('M12-F1 : aucun paywall sur Prières, Qibla, Coran, Mes défis', () => {
    for (const s of ['prayers', 'qibla', 'quran', 'struggles'] as const) expect(canShowPaywall(s)).toBe(false);
    expect(canShowPaywall('stats')).toBe(true);
  });
  it('M5-F8 statistiques : taux par prière sur 30 jours seulement', () => {
    const rows = [row(TODAY, [3, 3, 0, 3, 5]), row(addDays(TODAY, -1), [3, 0, 0, 3, 3]), row(addDays(TODAY, -40), [0, 0, 0, 0, 0])];
    expect(prayerRates(rows, TODAY, 'intermediate')).toEqual({ fajr: 100, dhuhr: 50, asr: 0, maghrib: 100, isha: 100 });
  });
});
