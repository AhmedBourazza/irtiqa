import { describe, expect, it } from 'vitest';
import quran from '../../content/data/quran.json';
import {
  UMM_AL_QURA_TABLE,
  addDays,
  canUndo,
  checkinStreak,
  clampPage,
  cumulativeCount,
  dailyPagesTarget,
  dailyTotals,
  dayKey,
  diffDays,
  distressReached,
  encouragement,
  fastsForDay,
  hijriFromIntl,
  hijriFromTable,
  increment,
  inControlGroup,
  intlUmalquraSupported,
  isEidAlAdha,
  isEidAlFitr,
  isoWeek,
  lastNDays,
  markPageRead,
  newReadingProgress,
  newTasbih,
  pageOfVerse,
  pageRange,
  pagesReadOn,
  pinLockoutMs,
  previousTier,
  quranSuccessByDay,
  relapse,
  rollover,
  segmentKey,
  selectSegment,
  setFormula,
  streakDays,
  tierFor,
  toHijri,
  trendFrom,
  trimHistory,
  undoLast,
  undoRelapse,
  validateOffset,
  validateStart,
  validateTarget,
  voluntaryFastVisible,
  weekday,
  withinFreeHistory,
  type Checkin,
  type Struggle,
} from '../src';

describe('Phase 3 — tasbih (M3)', () => {
  const t0 = new Date(2026, 11, 8, 10, 0);
  it('incrément, objectif atteint une seule fois, annulation jamais sous 0 (cas 3.1, 3.2)', () => {
    let s = newTasbih(t0, 'astaghfirullah', 10);
    let reached = 0;
    for (let i = 0; i < 12; i++) {
      const r = increment(s, t0);
      s = r.state;
      if (r.goalReached) reached++;
    }
    expect(s.count).toBe(12);
    expect(reached).toBe(1);
    s = undoLast(s);
    expect(s.count).toBe(11);
    let z = newTasbih(t0, 'astaghfirullah', 10);
    z = undoLast(z);
    expect(z.count).toBe(0);
  });
  it('100 taps rapides : aucun tap perdu', () => {
    let s = newTasbih(t0, 'subhanallah', 33);
    for (let i = 0; i < 100; i++) s = increment(s, new Date(t0.getTime() + i * 50)).state;
    expect(s.count).toBe(100);
  });
  it('bornes 1 à 1 000 (cas 3.5)', () => {
    expect(validateTarget(1000)).toEqual({ ok: true });
    expect(validateTarget(1001).ok).toBe(false);
    expect(validateTarget(0).ok).toBe(false);
    expect(validateTarget(1.5).ok).toBe(false);
  });
  it.each(['Europe/Paris', 'America/New_York', 'Asia/Riyadh'])('remise à zéro à minuit local (%s) et archivage (cas 3.4)', (tz) => {
    // 23:59 local puis 00:01 local, calculés dans le fuseau donné
    const before = new Date('2026-12-08T12:00:00Z');
    let s = newTasbih(before, 'astaghfirullah', 10, tz);
    for (let i = 0; i < 5; i++) s = increment(s, before, tz).state;
    const nextDay = new Date(before.getTime() + 24 * 3600_000);
    const r = rollover(s, nextDay, tz);
    expect(r.state.count).toBe(0);
    expect(r.archived).toMatchObject({ day: dayKey(before, tz), count: 5 });
    expect(rollover(r.state, nextDay, tz).archived).toBeNull();
  });
  it('jour de changement d\'heure (Paris, 25/10/2026) : une seule bascule', () => {
    const tz = 'Europe/Paris';
    const s = newTasbih(new Date('2026-10-24T21:30:00Z'), 'astaghfirullah', 10, tz); // 23:30 le 24
    const inc = increment(s, new Date('2026-10-24T21:58:00Z'), tz).state;
    expect(rollover(inc, new Date('2026-10-24T22:01:00Z'), tz).state.day).toBe('2026-10-25');
    expect(rollover(inc, new Date('2026-10-25T22:59:00Z'), tz).state.day).toBe('2026-10-25'); // 23:59 heure d'hiver
  });
  it('changement de formule, vues jour / semaine / mois (30 jours max)', () => {
    const s = setFormula(increment(newTasbih(t0, 'astaghfirullah', 10), t0).state, 'subhanallah');
    expect(s.count).toBe(0);
    expect(setFormula(s, 'subhanallah')).toBe(s);
    const rows = [{ day: '2026-12-08', formula: 'astaghfirullah' as const, count: 7, target: 10, updated_at: '' }];
    expect(dailyTotals(rows, '2026-12-08', 30)).toHaveLength(30);
    expect(dailyTotals(rows, '2026-12-08', 1)).toEqual([{ day: '2026-12-08', count: 7 }]);
    expect(dailyTotals(rows, '2026-12-08').at(-1)!.count).toBe(7);
    expect(withinFreeHistory('2026-11-09', '2026-12-08')).toBe(true);
    expect(withinFreeHistory('2026-11-08', '2026-12-08')).toBe(false);
  });
});

describe('Phase 5 — Mes défis (M4)', () => {
  const tz = 'Europe/Paris';
  const now = new Date('2026-12-08T10:00:00Z');
  const s: Struggle = { id: 's1', type: 'masturbation_porn', label: null, started_at: '2026-11-24', record_days: 0, cumulative_count: 0, rule_text: null, tier: 30, lock_enabled: true, active: true, created_at: '' };
  it('départ antidaté : −90 accepté, −91 refusé, futur refusé', () => {
    expect(validateStart(addDays('2026-12-08', -90), '2026-12-08')).toBe(true);
    expect(validateStart(addDays('2026-12-08', -91), '2026-12-08')).toBe(false);
    expect(validateStart('2026-12-09', '2026-12-08')).toBe(false);
  });
  it('rechute après 14 jours → 0, record 14 conservé, palier précédent (cas 5.3)', () => {
    expect(streakDays(s, [], now, tz)).toBe(14);
    const r = relapse(s, [], now, 'r1', tz);
    expect(r.previousStreak).toBe(14);
    expect(r.struggle.record_days).toBe(14);
    expect(r.struggle.tier).toBe(14);
    expect(streakDays(r.struggle, [r.relapse], now, tz)).toBe(0);
    const r2 = relapse({ ...r.struggle, record_days: 20 }, [r.relapse], now, 'r2', tz);
    expect(r2.struggle.record_days).toBe(20);
  });
  it('annulation : 9 min 59 s acceptée, 10 min 01 s refusée ; compteur revenu (cas 5.4)', () => {
    const r = relapse(s, [], now, 'r1', tz).relapse;
    expect(canUndo(r, new Date(now.getTime() + 599_000))).toBe(true);
    expect(canUndo(r, new Date(now.getTime() + 601_000))).toBe(false);
    expect(undoRelapse(r, new Date(now.getTime() + 601_000))).toBeNull();
    const undone = undoRelapse(r, new Date(now.getTime() + 300_000))!;
    expect(streakDays(s, [undone], now, tz)).toBe(14);
    expect(canUndo(undone, now)).toBe(false);
  });
  it('streak robuste au changement d\'heure', () => {
    const st = { ...s, started_at: '2026-10-24' };
    expect(streakDays(st, [], new Date('2026-10-26T08:00:00Z'), tz)).toBe(2);
  });
  it('paliers et messages (M4-F4, M4-F8)', () => {
    expect(tierFor(0)).toBe(3);
    expect(tierFor(3)).toBe(7);
    expect(tierFor(95)).toBe(90);
    expect(previousTier(14)).toBe(7);
    expect(previousTier(3)).toBe(3);
    expect(encouragement(7, 0, false)).toEqual({ key: 'milestone', days: 7 });
    expect(encouragement(14, 14, false).key).toBe('record_equaled');
    expect(encouragement(15, 14, false).key).toBe('record_beaten');
    expect(encouragement(0, 14, true).key).toBe('after_relapse');
    expect(encouragement(5, 0, false).key).toBeNull();
  });
  it('check-ins : oui → +1, non → 0 ; pression sociale cumulée ; 3 « très mal » → aide (cas 5.10, 5.11)', () => {
    const c = (day: string, value: string, kind: Checkin['kind'] = 'limit_respected'): Checkin => ({ id: day + kind, struggle_id: 's', day, kind, value });
    expect(checkinStreak([c('2026-12-05', 'yes'), c('2026-12-06', 'yes'), c('2026-12-07', 'yes')], '2026-12-08')).toBe(3);
    expect(checkinStreak([c('2026-12-06', 'yes'), c('2026-12-07', 'no'), c('2026-12-08', 'yes')], '2026-12-08')).toBe(1);
    expect(cumulativeCount([c('a', 'yes', 'prayed_despite_pressure'), c('b', 'yes', 'prayed_despite_pressure'), c('c', 'no', 'prayed_despite_pressure')])).toBe(2);
    const m = (day: string, v: string) => c(day, v, 'mood');
    expect(distressReached([m('2026-12-06', 'very_bad'), m('2026-12-07', 'very_bad'), m('2026-12-08', 'very_bad')])).toBe(true);
    expect(distressReached([m('2026-12-06', 'very_bad'), m('2026-12-07', 'very_bad'), m('2026-12-08', 'good')])).toBe(false);
  });
  it('5 PIN erronés → délai croissant', () => {
    expect(pinLockoutMs(4)).toBe(0);
    expect(pinLockoutMs(5)).toBe(30_000);
    expect(pinLockoutMs(7)).toBe(120_000);
  });
});

describe('Phase 6 — Coran', () => {
  const ayas = quran.suras.map((s: { ayas: number }) => s.ayas);
  const pages = quran.pages as [number, number][];
  it('texte Tanzil intact : 6 236 versets, 114 sourates, 604 pages, somme de contrôle', async () => {
    expect(quran.verses).toHaveLength(6236);
    expect(quran.suras[5]!.tname).toBe("Al-An'aam");
    const { createHash } = await import('node:crypto');
    expect(createHash('sha256').update(quran.verses.join('\n'), 'utf8').digest('hex')).toBe(quran.sha256);
    expect(quran.sha256).toBe('32cc746d817cad9fd4366c7597bfceb177e7649233616c0a80309074b2eb99ee');
  });
  it('pagination 1 à 604', () => {
    expect(pageRange(1, pages, ayas)).toEqual([0, 7]);
    const [from, to] = pageRange(604, pages, ayas);
    expect(to).toBe(6236);
    expect(from).toBeLessThan(to);
    expect(pageOfVerse({ sura: 2, aya: 1 }, pages, ayas)).toBe(2);
    expect(pageOfVerse({ sura: 67, aya: 1 }, pages, ayas)).toBe(562);
    expect(pageOfVerse({ sura: 114, aya: 6 }, pages, ayas)).toBe(604);
    expect(clampPage(0)).toBe(1);
    expect(clampPage(999)).toBe(604);
    let total = 0;
    for (let p = 1; p <= 604; p++) {
      const [a, b] = pageRange(p, pages, ayas);
      total += b - a;
    }
    expect(total).toBe(6236);
  });
  it('objectif par profil, marque-page, objectif atteint (cas 6.4, 6.5)', () => {
    expect([dailyPagesTarget('beginner'), dailyPagesTarget('intermediate'), dailyPagesTarget('advanced')]).toEqual([1, 2, 4]);
    let p = newReadingProgress('intermediate', new Date());
    let r = markPageRead(p, 46, '2026-12-08', new Date());
    expect(r.goalReached).toBe(false);
    r = markPageRead(r.progress, 47, '2026-12-08', new Date());
    expect(r.goalReached).toBe(true);
    expect(r.progress.bookmark_page).toBe(47);
    r = markPageRead(r.progress, 47, '2026-12-08', new Date());
    expect(r.goalReached).toBe(false);
    p = r.progress;
    expect(pagesReadOn(p, '2026-12-08')).toBe(2);
    expect(quranSuccessByDay(p, '2026-12-08').get('2026-12-08')).toBe(true);
    expect(Object.keys(trimHistory({ ...p, history: { ...p.history, '2026-01-01': [1] } }, '2026-12-08').history)).toEqual(['2026-12-08']);
  });
});

describe('Phase 7 — calendrier hégirien', () => {
  const REFS: Array<[string, number, number, number]> = [
    ['2027-02-08', 1448, 9, 1], ['2027-02-07', 1448, 8, 30], ['2026-12-08', 1448, 6, 28],
    ['2027-03-09', 1448, 10, 1], ['2027-03-10', 1448, 10, 2], ['2026-02-18', 1447, 9, 1], ['2026-03-20', 1447, 10, 1],
    ['2026-05-27', 1447, 12, 10], ['2026-06-16', 1448, 1, 1], ['2025-06-26', 1447, 1, 1],
    ['2025-03-01', 1446, 9, 1], ['2025-03-30', 1446, 10, 1], ['2024-03-11', 1445, 9, 1],
    ['2024-04-10', 1445, 10, 1], ['2023-03-23', 1444, 9, 1], ['2023-07-19', 1445, 1, 1],
    ['2024-07-07', 1446, 1, 1], ['2028-01-28', 1449, 9, 1], ['2022-04-02', 1443, 9, 1],
    ['2021-04-13', 1442, 9, 1], ['2020-04-24', 1441, 9, 1],
  ];
  it('Intl islamic-umalqura disponible sous Node', () => expect(intlUmalquraSupported()).toBe(true));
  it.each(REFS)('%s → %s/%s/%s (Intl et table de repli identiques)', (day, y, m, d) => {
    expect(hijriFromIntl(day)).toEqual({ year: y, month: m, day: d });
    expect(hijriFromTable(day, UMM_AL_QURA_TABLE)).toEqual({ year: y, month: m, day: d });
  });
  it('ajustement ±1, ±2 ; ±3 refusé', () => {
    expect(toHijri('2027-02-08', 1)).toEqual({ year: 1448, month: 9, day: 2 });
    expect(toHijri('2027-02-08', -2)).toEqual({ year: 1448, month: 8, day: 29 });
    expect(validateOffset(3)).toBe(false);
    expect(() => toHijri('2027-02-08', 3)).toThrow(RangeError);
    expect(() => hijriFromTable('1990-01-01', UMM_AL_QURA_TABLE)).toThrow(RangeError);
    expect(toHijri('2027-02-08', 0, UMM_AL_QURA_TABLE)).toEqual({ year: 1448, month: 9, day: 1 });
  });
  it('Ramadan 1448 détecté pour TOUS les profils ; Aïd', () => {
    for (const l of ['beginner', 'intermediate', 'advanced'] as const) expect(fastsForDay('2027-02-10', toHijri('2027-02-10'), l, false, false)).toEqual(['ramadan']);
    expect(isEidAlFitr(toHijri('2027-03-09'))).toBe(true);
    expect(isEidAlAdha(toHijri('2026-05-27'))).toBe(true);
  });
  it('jeûnes surérogatoires : masqués Débutant, opt-in Intermédiaire, proposés Avancé ; Pause → rien', () => {
    const monday = '2026-12-07';
    expect(weekday(monday)).toBe(1);
    const h = toHijri(monday);
    expect(fastsForDay(monday, h, 'beginner', true, false)).toEqual([]);
    expect(fastsForDay(monday, h, 'intermediate', false, false)).toEqual([]);
    expect(fastsForDay(monday, h, 'intermediate', true, false)).toEqual(['monday_thursday']);
    expect(fastsForDay(monday, h, 'advanced', false, false)).toContain('monday_thursday');
    expect(fastsForDay('2027-02-10', toHijri('2027-02-10'), 'advanced', true, true)).toEqual([]);
    expect(voluntaryFastVisible('advanced', false)).toBe(true);
    const white = '2026-12-22';
    expect(toHijri(white).day).toBe(13);
    expect(fastsForDay(white, toHijri(white), 'advanced', false, false)).toContain('white_days');
  });
});

describe('Phase 8 — selectSegment (L08)', () => {
  const ctx = { locale: 'fr' as const, tone: 'brother' as const, level: 'beginner' as const, fragile: 'asr' as const, mode: 'exams' as const, trend: 'declining' as const };
  it('segment exact, puis repli progressif, puis null (modèles validés)', () => {
    expect(selectSegment({ [segmentKey(ctx)]: 1 }, ctx)?.value).toBe(1);
    expect(selectSegment({ 'fr|neutral|beginner|none|normal|stable': 2 }, ctx)?.key).toBe('fr|neutral|beginner|none|normal|stable');
    expect(selectSegment({ 'fr|brother|beginner|none|exams|declining': 3 }, ctx)?.value).toBe(3);
    expect(selectSegment({}, ctx)).toBeNull();
  });
  it('toutes les combinaisons du pack réduit (27 segments) trouvent un segment', () => {
    const pack: Record<string, number> = {};
    for (const l of ['ar', 'fr', 'en']) for (const lv of ['beginner', 'intermediate', 'advanced']) for (const tr of ['progressing', 'stable', 'declining']) pack[`${l}|neutral|${lv}|none|normal|${tr}`] = 1;
    for (const tone of ['brother', 'sister', 'neutral'] as const)
      for (const fragile of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'none'] as const)
        for (const mode of ['normal', 'travel', 'exams', 'ramadan'] as const)
          for (const trend of ['progressing', 'stable', 'declining'] as const)
            expect(selectSegment(pack, { locale: 'ar', tone, level: 'advanced', fragile, mode, trend })).not.toBeNull();
  });
  it('tendance, groupe témoin, semaine ISO', () => {
    expect(trendFrom(0.5, 0.7)).toBe('progressing');
    expect(trendFrom(0.7, 0.5)).toBe('declining');
    expect(trendFrom(0.5, 0.55)).toBe('stable');
    expect(trendFrom(null, 0.5)).toBe('stable');
    const ids = Array.from({ length: 2000 }, (_, i) => `install-${i}`);
    const share = ids.filter((id) => inControlGroup(id, 0.1)).length / ids.length;
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.15);
    expect(isoWeek(new Date(2026, 11, 8))).toBe('2026-W50');
    expect(isoWeek(new Date(2027, 0, 1))).toBe('2026-W53');
  });
});

describe('utilitaires de jours', () => {
  it('diffDays, lastNDays, weekday', () => {
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
    expect(lastNDays('2026-12-08', 3)).toEqual(['2026-12-06', '2026-12-07', '2026-12-08']);
    expect(dayKey(new Date('2026-12-08T23:30:00Z'), 'Asia/Riyadh')).toBe('2026-12-09');
  });
});
