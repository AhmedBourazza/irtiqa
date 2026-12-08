import { describe, expect, it } from 'vitest';
import { addDays, earnedBadges, fajrStreak, fivePrayersStreak, gratitudeStreak, newlyEarned, normalizeGratitude, upsertGratitude, type BadgeInputs } from '../src';

const today = '2026-12-08';
const base: BadgeInputs = { today, prayerDays: {}, quranPagesRead: 0, khatm: false, istighfarTotal: 0, struggleBest: 0, comeback: false, openDays: [], openedBeforeFajr: false, gratitudeStreak: 0 };
const days = (n: number, statuses: (number | null)[], from = today) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(from, -i), { statuses }]));

describe('badges', () => {
  it('aucun badge au départ', () => expect(earnedBadges(base)).toEqual([]));
  it('Fajr Warrior bronze à 7 jours, or à 30', () => {
    expect(earnedBadges({ ...base, prayerDays: days(7, [2, null, null, null, null]) })).toEqual(['fajr_bronze']);
    expect(earnedBadges({ ...base, prayerDays: days(30, [1, 0, 0, 0, 0]) })).toEqual(['fajr_bronze', 'fajr_gold']);
  });
  it('le streak tolère que la journée en cours ne soit pas encore faite', () => {
    const pd = days(7, [2, 2, 2, 2, 2], addDays(today, -1));
    expect(fajrStreak({ today, prayerDays: pd })).toBe(7);
    expect(fivePrayersStreak({ today, prayerDays: pd })).toBe(7);
  });
  it('une prière manquée (0) ou en pause (5) casse le streak des 5', () => {
    const pd = { ...days(7, [2, 2, 2, 2, 2]), [addDays(today, -3)]: { statuses: [2, 2, 5, 2, 2] } };
    expect(fivePrayersStreak({ today, prayerDays: pd })).toBe(3);
  });
  it('Full Stack à 7 jours des 5, Pilier à 90', () => {
    expect(earnedBadges({ ...base, prayerDays: days(90, [3, 3, 3, 3, 4]) })).toEqual(['fajr_bronze', 'fajr_gold', 'full_stack', 'pillar']);
  });
  it('Coran, dhikr, défis, retour, lève-tôt, en feu, gratitude', () => {
    const all = earnedBadges({ ...base, quranPagesRead: 604, khatm: true, istighfarTotal: 1000, struggleBest: 90, comeback: true, openedBeforeFajr: true, openDays: Object.keys(days(7, [])), gratitudeStreak: 7 });
    expect(all).toEqual(['first_page', 'khatm', 'dhikr_master', 'clean30', 'warrior90', 'comeback', 'early_bird', 'on_fire', 'gratitude']);
  });
  it('seuils non atteints', () => {
    expect(earnedBadges({ ...base, istighfarTotal: 999, struggleBest: 29, gratitudeStreak: 6, openDays: Object.keys(days(6, [])) })).toEqual([]);
  });
  it('newlyEarned ne renvoie que les nouveaux', () => {
    expect(newlyEarned(['first_page'], { ...base, quranPagesRead: 3, istighfarTotal: 1200 })).toEqual(['dhikr_master']);
  });
});

describe('gratitude', () => {
  it('3 éléments remplis requis, espaces retirés, longueur bornée', () => {
    expect(normalizeGratitude([' a ', 'b', '']).ok).toBe(false);
    const r = normalizeGratitude(['a', 'b', 'x'.repeat(500)]);
    expect(r.ok).toBe(true);
    expect(r.items[2]).toHaveLength(200);
  });
  it('upsert remplace la journée et trie du plus récent au plus ancien', () => {
    const now = new Date('2026-12-08T10:00:00Z');
    let e = upsertGratitude([], '2026-12-07', ['a', 'b', 'c'], now);
    e = upsertGratitude(e, '2026-12-08', ['d', 'e', 'f'], now);
    e = upsertGratitude(e, '2026-12-08', ['g', 'h', 'i'], now);
    expect(e.map((x) => x.day)).toEqual(['2026-12-08', '2026-12-07']);
    expect(e[0]!.items[0]).toBe('g');
    expect(gratitudeStreak(e, today)).toBe(2);
    expect(gratitudeStreak(e, '2026-12-10')).toBe(0);
  });
});
