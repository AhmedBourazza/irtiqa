import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFS,
  MAX_SCHEDULED,
  canAddDhikrReminder,
  computeDays,
  dailyCap,
  emptyPrayerDay,
  getFragilePrayers,
  plan,
  reductionState,
  setPrayer,
  snooze,
  type NotificationLogEntry,
  type PlanInput,
} from '../src';

const settings = { lat: 48.8566, lon: 2.3522, method: 'MuslimWorldLeague' as const, asr: 'shafi' as const };
const now = new Date('2026-12-08T00:01:00');
const days = computeDays('2026-12-08', 30, settings);
const base: PlanInput = {
  days, level: 'beginner', mode: 'none', softStartPrayers: [], prefs: DEFAULT_PREFS,
  fragile: ['fajr', 'asr', 'isha', 'dhuhr', 'maghrib'], gender: 'brother', now, shafWitr: false, struggleActive: false,
};
const perDay = (n: ReturnType<typeof plan>) => {
  const m = new Map<string, number>();
  for (const x of n) {
    const k = x.at.toDateString();
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
};

describe('M9-F1 plan de notifications par profil', () => {
  it('Débutant : ≤ 3 notifications par jour tout compris, sur 30 jours simulés, quel que soit le paramétrage', () => {
    const p = plan({ ...base, prefs: { ...DEFAULT_PREFS, dhikrTimes: ['08:00', '13:00'], contentTime: '09:00', struggleReminder: true, fastingReminders: true }, struggleActive: true, fastingDays: days.map((d) => d.day) });
    for (const n of perDay(p).values()) expect(n).toBeLessThanOrEqual(3);
    expect(p.every((n) => n.kind === 'prayer')).toBe(true);
    expect(new Set(p.map((n) => n.prayer))).toEqual(new Set(['fajr', 'asr', 'isha']));
  });
  it('jamais de rappel surérogatoire (Shaf\'/Witr) pour un Débutant', () => {
    expect(plan({ ...base, shafWitr: true }).some((n) => n.kind === 'shaf_witr')).toBe(false);
  });
  it('Intermédiaire : 5 prières + 1 rappel d\'objectif', () => {
    const p = plan({ ...base, level: 'intermediate', now: new Date('2026-12-07T00:00:00') });
    const first = p.filter((n) => n.id.includes('2026-12-08'));
    expect(first.filter((n) => n.kind === 'prayer')).toHaveLength(5);
    expect(first.filter((n) => n.kind === 'goal')).toHaveLength(1);
  });
  it('Avancé : Shaf\' et Witr', () => {
    expect(plan({ ...base, level: 'advanced', shafWitr: true }).some((n) => n.kind === 'shaf_witr')).toBe(true);
  });
  it('≤ 64 notifications planifiées au total', () => {
    const p = plan({ ...base, level: 'advanced', shafWitr: true, prefs: { ...DEFAULT_PREFS, dhikrTimes: ['08:00'] } });
    expect(p.length).toBeLessThanOrEqual(MAX_SCHEDULED);
    expect(p.length).toBe(MAX_SCHEDULED);
    expect(dailyCap('advanced')).toBeGreaterThan(dailyCap('beginner'));
  });
  it('Pause → aucune notification ; notifications désactivées → aucune', () => {
    expect(plan({ ...base, mode: 'pause' })).toEqual([]);
    expect(plan({ ...base, prefs: { ...DEFAULT_PREFS, enabled: false } })).toEqual([]);
  });
  it('délai 10 min avant la prière, ordre chronologique, rien dans le passé', () => {
    const p = plan({ ...base, level: 'intermediate' });
    const fajr = p.find((n) => n.id === 'prayer-2026-12-08-fajr')!;
    expect(days[0]!.windows[0]!.start.getTime() - fajr.at.getTime()).toBe(10 * 60_000);
    for (let i = 1; i < p.length; i++) expect(p[i]!.at.getTime()).toBeGreaterThanOrEqual(p[i - 1]!.at.getTime());
    expect(p.every((n) => n.at > now)).toBe(true);
  });
  it('démarrage en douceur : seules les prières choisies ; prières choisies par l\'utilisateur', () => {
    expect(new Set(plan({ ...base, softStartPrayers: [3] }).map((n) => n.prayer))).toEqual(new Set(['maghrib']));
    expect(new Set(plan({ ...base, prefs: { ...DEFAULT_PREFS, chosenPrayers: ['dhuhr'] } }).map((n) => n.prayer))).toEqual(new Set(['dhuhr']));
  });
  it('Jumu\'ah : libellé dédié pour un frère qui l\'a demandé', () => {
    const p = plan({ ...base, level: 'intermediate', prefs: { ...DEFAULT_PREFS, jumuahReminder: true } });
    expect(p.find((n) => n.id === 'prayer-2026-12-11-dhuhr')!.titleKey).toBe('notif.jumuahTitle');
    const sister = plan({ ...base, level: 'intermediate', gender: 'sister', prefs: { ...DEFAULT_PREFS, jumuahReminder: true } });
    expect(sister.find((n) => n.id === 'prayer-2026-12-11-dhuhr')!.titleKey).toBe('notif.prayerTitle');
  });
  it('libellés neutres pour le défi (jamais le nom de la lutte)', () => {
    const p = plan({ ...base, level: 'advanced', struggleActive: true, prefs: { ...DEFAULT_PREFS, struggleReminder: true } });
    const s = p.find((n) => n.kind === 'struggle');
    expect(s?.titleKey).toBe('notif.struggleTitle');
    expect(JSON.stringify(s)).not.toMatch(/masturb|porn/i);
  });
  it('jeûne recommandé la veille (hors Débutant), contenu quotidien', () => {
    const p = plan({ ...base, level: 'advanced', fastingDays: ['2026-12-10'], prefs: { ...DEFAULT_PREFS, fastingReminders: true, contentTime: '09:00' } });
    expect(p.some((n) => n.id === 'fasting-2026-12-09')).toBe(true);
    expect(p.some((n) => n.kind === 'content')).toBe(true);
  });
  it('« Rappelle-moi dans 15 min » (cas 2.12)', () => {
    const n = plan(base)[0]!;
    const s = snooze(n, now);
    expect(s.at.getTime() - now.getTime()).toBe(15 * 60_000);
    expect(s.id).not.toBe(n.id);
  });
});

describe('M5-F5 prières fragiles (la plus manquée sur 14 jours)', () => {
  it('ordre par défaut sans historique, puis la plus manquée', () => {
    expect(getFragilePrayers([], '2026-12-08', 'beginner', 3)).toEqual(['fajr', 'asr', 'isha']);
    const t = new Date('2026-12-01T12:00:00Z');
    const rows = Array.from({ length: 10 }, (_, i) => {
      let r = emptyPrayerDay(`2026-11-${String(28 + (i % 2)).padStart(2, '0')}`, t);
      r = { ...r, day: `2026-12-0${i % 7 + 1}` };
      for (const p of ['fajr', 'dhuhr', 'asr', 'isha'] as const) r = setPrayer(r, p, 3, t);
      return setPrayer(r, 'maghrib', 0, t);
    });
    expect(getFragilePrayers(rows, '2026-12-08', 'intermediate', 1)).toEqual(['maghrib']);
    expect(getFragilePrayers([{ ...rows[0]!, day: '2026-01-01' }], '2026-12-08', 'beginner', 1)).toEqual(['fajr']);
  });
});

describe('M9-F3 réduction automatique', () => {
  const log = (kind: NotificationLogEntry['kind'], n: number, ignored = true): NotificationLogEntry[] =>
    Array.from({ length: n }, (_, i) => ({ kind, scheduled_at: `2026-12-0${i + 1}T09:00:00Z`, opened_at: ignored ? null : 'x', ignored }));
  it('5 contenus ignorés d\'affilée → fréquence ÷ 2 ; jamais pour les prières', () => {
    const r = reductionState([...log('content', 5), ...log('prayer', 10)], now, now);
    expect(r.halved.has('content')).toBe(true);
    expect(r.halved.has('prayer')).toBe(false);
    expect(reductionState(log('content', 4), now, now).halved.size).toBe(0);
    expect(reductionState(log('content', 5, false), now, now).halved.size).toBe(0);
    const p = plan({ ...base, level: 'advanced', prefs: { ...DEFAULT_PREFS, contentTime: '09:00', dhikrTimes: ['08:00'] }, log: [...log('content', 5), ...log('dhikr', 5)], lastOpenedAt: now });
    // fréquence ÷ 2 : un jour sur deux au plus (jamais deux jours consécutifs), contre tous les jours sans réduction
    const daysOf = (q: typeof p, k: string) => q.filter((n) => n.kind === k).map((n) => Math.round(n.at.getTime() / 86_400_000));
    for (const k of ['content', 'dhikr']) {
      const ds = daysOf(p, k);
      expect(ds.length).toBeGreaterThan(0);
      for (let i = 1; i < ds.length; i++) expect(ds[i]! - ds[i - 1]!).toBeGreaterThanOrEqual(2);
    }
    const normal = plan({ ...base, level: 'advanced', prefs: { ...DEFAULT_PREFS, contentTime: '09:00', dhikrTimes: ['08:00'] }, lastOpenedAt: now });
    const nd = daysOf(normal, 'content');
    expect(nd.slice(1).every((d, i) => d - nd[i]! === 1)).toBe(true);
    expect(p.filter((n) => n.kind === 'prayer').length).toBeGreaterThan(normal.filter((n) => n.kind === 'prayer').length - 1);
  });
  it('3 jours sans ouverture → contenu en pause, un seul message doux ; rappels de prière maintenus (30 jours)', () => {
    const away = new Date(now.getTime() - 4 * 86_400_000);
    const r = reductionState([], away, now);
    expect(r.contentPaused).toBe(true);
    expect(r.gentleReturnDue).toBe(true);
    const p = plan({ ...base, level: 'intermediate', prefs: { ...DEFAULT_PREFS, contentTime: '09:00' }, lastOpenedAt: away });
    expect(p.filter((n) => n.kind === 'content')).toHaveLength(0);
    expect(p.filter((n) => n.kind === 'gentle_return')).toHaveLength(1);
    expect(p.filter((n) => n.kind === 'prayer').length).toBeGreaterThan(40);
    expect(reductionState([], null, now).contentPaused).toBe(false);
    expect(reductionState([], new Date(now.getTime() - 9 * 86_400_000), now).gentleReturnDue).toBe(false);
  });
});

describe('M3-F5 rappel doux de dhikr compté dans le plafond', () => {
  it('Débutant avec 3 rappels de prière → refus explicite', () => {
    expect(canAddDhikrReminder('beginner', 3, 0)).toBe(false);
    expect(canAddDhikrReminder('beginner', 2, 0)).toBe(true);
    expect(canAddDhikrReminder('intermediate', 5, 0)).toBe(true);
  });
});
