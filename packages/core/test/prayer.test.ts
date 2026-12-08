import { describe, expect, it } from 'vitest';
import fixtures from './fixtures/prayer-times.json';
import { referenceAsr } from './helpers/solar';
import {
  STATUS,
  computeDay,
  computeDays,
  computeStatus,
  currentWindow,
  displayedStatus,
  emptyPrayerDay,
  isSuccess,
  mergePrayerDay,
  nextPrayer,
  qibla,
  setPrayer,
  turnBy,
  type CalcMethod,
  type PrayerWindow,
} from '../src';

const hhmm = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
const minutes = (s: string) => {
  const [h, m] = s.slice(0, 5).split(':').map(Number);
  return h! * 60 + m!;
};

describe('M2-F1 computeDay contre une référence indépendante (aladhan), écart ≤ 1 min', () => {
  const cases = (fixtures as { cases: Array<{ city: string; lat: number; lon: number; tz: string; method: string; day: string; times: Record<string, string> }> }).cases;
  it('36 cas : 6 villes × 3 méthodes × 2 dates', () => expect(cases).toHaveLength(36));
  it.each(cases.map((c) => [`${c.city} ${c.method} ${c.day}`, c] as const))('%s', (_n, c) => {
    const d = computeDay(c.day, { lat: c.lat, lon: c.lon, method: c.method as CalcMethod, asr: 'shafi' });
    const got = {
      fajr: d.windows[0]!.start, sunrise: d.sunrise, dhuhr: d.windows[1]!.start,
      asr: d.windows[2]!.start, maghrib: d.windows[3]!.start, isha: d.windows[4]!.start,
    };
    // Asr : arbitre astronomique indépendant (NOAA) — aladhan/PrayTimes diverge de 1-2 min près des équinoxes (cf. rapport Phase 2)
    const asrRef = referenceAsr(c.day, c.lat, c.lon);
    expect(Math.abs(got.asr.getTime() - asrRef.getTime()), `asr ${got.asr.toISOString()} vs NOAA ${asrRef.toISOString()}`).toBeLessThanOrEqual(60_000);
    const asrAladhan = Math.abs(minutes(hhmm(got.asr, 'UTC')) - minutes(c.times.asr!));
    expect(Math.min(asrAladhan, 1440 - asrAladhan)).toBeLessThanOrEqual(2);
    for (const [k, ref] of Object.entries(c.times)) {
      if (k === 'asr') continue;
      const diff = Math.abs(minutes(hhmm(got[k as keyof typeof got], 'UTC')) - minutes(ref));
      expect(Math.min(diff, 1440 - diff), `${k} ${hhmm(got[k as keyof typeof got], 'UTC')} vs ${ref}`).toBeLessThanOrEqual(1);
    }
  });
});

describe('hautes latitudes et changement d\'heure', () => {
  const tromso = { lat: 69.6492, lon: 18.9553, method: 'MuslimWorldLeague' as const, asr: 'shafi' as const };
  it.each(['2026-06-21', '2026-12-21'])('Tromsø %s : aucun NaN, aucune exception, créneaux ordonnés', (day) => {
    const d = computeDay(day, tromso);
    for (const w of d.windows) {
      expect(Number.isNaN(w.start.getTime())).toBe(false);
      expect(Number.isNaN(w.end.getTime())).toBe(false);
      expect(w.end.getTime()).toBeGreaterThan(w.start.getTime());
    }
    expect(d.fallbackLat).not.toBeNull(); // jour / nuit polaire → latitude de repli signalée à l'UI
    expect(computeDay('2026-03-20', tromso).fallbackLat).toBeNull();
    expect(computeDay(day, { ...tromso, lat: -69.6492 }).windows).toHaveLength(5);
  });
  it.each(['2026-03-29', '2026-10-25'])('Paris, jour de changement d\'heure %s : créneaux valides et croissants', (day) => {
    const d = computeDay(day, { lat: 48.8566, lon: 2.3522, method: 'MuslimWorldLeague', asr: 'shafi' });
    const starts = d.windows.map((w) => w.start.getTime());
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    for (const w of d.windows) expect(w.end.getTime()).toBeGreaterThan(w.start.getTime());
  });
  it('30 jours précalculés, angles personnalisés et Hanafi', () => {
    const days = computeDays('2026-12-01', 30, { lat: 45.75, lon: 4.85, method: 'Other', asr: 'hanafi', customAngles: { fajr: 12, isha: 12 } });
    expect(days).toHaveLength(30);
    const shafi = computeDay('2026-12-01', { lat: 45.75, lon: 4.85, method: 'MuslimWorldLeague', asr: 'shafi' });
    expect(days[0]!.windows[2]!.start.getTime()).toBeGreaterThan(shafi.windows[2]!.start.getTime());
    const custom = computeDay('2026-12-01', { lat: 45.75, lon: 4.85, method: 'MuslimWorldLeague', asr: 'shafi', customAngles: { fajr: 12, isha: 12 } });
    expect(custom.windows[0]!.start.getTime()).toBeGreaterThan(shafi.windows[0]!.start.getTime());
    expect(computeDay('2026-12-01', { lat: 45.75, lon: 4.85, method: 'Nope' as CalcMethod, asr: 'shafi' }).windows).toHaveLength(5);
  });
  it('fins de créneau : Fajr→lever, Dhuhr→Asr, Asr→Maghrib (+jaunissement), Maghrib→Isha, Isha→Fajr du lendemain (+minuit)', () => {
    const s = { lat: 48.8566, lon: 2.3522, method: 'MuslimWorldLeague' as const, asr: 'shafi' as const };
    const d = computeDay('2026-12-08', s);
    const n = computeDay('2026-12-09', s);
    const [f, dh, a, m, i] = d.windows;
    expect(f!.end).toEqual(d.sunrise);
    expect(dh!.end).toEqual(a!.start);
    expect(a!.end).toEqual(m!.start);
    expect(a!.softEnd!.getTime()).toBeLessThan(m!.start.getTime());
    expect(m!.end).toEqual(i!.start);
    expect(i!.end).toEqual(n.windows[0]!.start);
    expect(i!.softEnd!.getTime()).toBeGreaterThan(i!.start.getTime());
  });
});

describe('Jumu\'ah (M2-F10)', () => {
  it('le vendredi, Dhuhr est marqué Jumu\'ah', () => {
    const s = { lat: 48.85, lon: 2.35, method: 'MuslimWorldLeague' as const, asr: 'shafi' as const };
    expect(computeDay('2026-12-11', s).isFriday).toBe(true);
    expect(computeDay('2026-12-11', s).windows[1]!.jumuah).toBe(true);
    expect(computeDay('2026-12-10', s).windows[1]!.jumuah).toBe(false);
  });
});

describe('L02 computeStatus aux bornes exactes, pour les 5 prières', () => {
  const d = computeDay('2026-12-08', { lat: 48.8566, lon: 2.3522, method: 'MuslimWorldLeague', asr: 'shafi' });
  const at = (w: PrayerWindow, ms: number) => new Date(w.start.getTime() + ms);
  it.each(d.windows.map((w) => [w.name, w] as const))('%s', (_n, w) => {
    expect(computeStatus(w, at(w, 0))).toBe(STATUS.START_OF_TIME);
    expect(computeStatus(w, at(w, 29 * 60_000 + 59_000))).toBe(STATUS.START_OF_TIME);
    expect(computeStatus(w, at(w, 30 * 60_000))).toBe(STATUS.IN_TIME);
    expect(computeStatus(w, new Date(w.end.getTime() - 1000))).toBe(STATUS.IN_TIME);
    expect(computeStatus(w, new Date(w.end.getTime() + 1000))).toBe(STATUS.LATE);
    expect(computeStatus(w, w.end)).toBe(STATUS.LATE);
    expect(computeStatus(w, new Date(w.start.getTime() - 1000))).toBeNull();
  });
  it('Voyage : regroupement Dhuhr + Asr et Maghrib + Isha → 4 ; Pause → 5', () => {
    const [, dhuhr, asr, maghrib, isha] = d.windows;
    for (const w of [dhuhr!, asr!, maghrib!, isha!]) expect(computeStatus(w, at(w, 90 * 60_000), { mode: 'travel', combined: true })).toBe(STATUS.COMBINED);
    expect(computeStatus(asr!, at(asr!, 5 * 60_000), { mode: 'travel' })).toBe(STATUS.START_OF_TIME);
    expect(computeStatus(maghrib!, at(maghrib!, 0), { mode: 'pause' })).toBe(STATUS.PAUSE);
  });
  it('cas 2.4 / 2.5 / 2.6 : Maghrib à M+15 → début ; M+60 → dans le temps ; après Isha → en retard', () => {
    const m = d.windows[3]!;
    expect(computeStatus(m, at(m, 15 * 60_000))).toBe(3);
    expect(computeStatus(m, at(m, 60 * 60_000))).toBe(m.end.getTime() > at(m, 60 * 60_000).getTime() ? 2 : 1);
    expect(computeStatus(m, new Date(m.end.getTime() + 60_000))).toBe(1);
  });
  it('durée « début du temps » configurable (config distante)', () => {
    const w = d.windows[1]!;
    expect(computeStatus(w, at(w, 20 * 60_000), { startOfTimeMinutes: 15 })).toBe(STATUS.IN_TIME);
  });
});

describe('réussite selon le profil', () => {
  it('Débutant : 2 et 3 = réussite ; Intermédiaire / Avancé : 3 et 4, 2 = partielle', () => {
    expect(isSuccess(2, 'beginner')).toBe('success');
    expect(isSuccess(3, 'beginner')).toBe('success');
    expect(isSuccess(1, 'beginner')).toBe('fail');
    expect(isSuccess(2, 'intermediate')).toBe('partial');
    expect(isSuccess(3, 'advanced')).toBe('success');
    expect(isSuccess(4, 'intermediate')).toBe('success');
    expect(isSuccess(0, 'advanced')).toBe('fail');
    expect(isSuccess(5, 'advanced')).toBe('neutral');
    expect(isSuccess(null, 'advanced')).toBe('unknown');
    expect(isSuccess(1, 'intermediate', true)).toBe('success');
  });
});

describe('prochaine prière, ligne du jour, fusion par case', () => {
  const s = { lat: 48.8566, lon: 2.3522, method: 'MuslimWorldLeague' as const, asr: 'shafi' as const };
  const days = computeDays('2026-12-08', 2, s);
  it('nextPrayer / currentWindow', () => {
    const noon = new Date(days[0]!.windows[1]!.start.getTime() + 60_000);
    expect(nextPrayer(days, noon)?.name).toBe('asr');
    expect(currentWindow(days, noon)?.name).toBe('dhuhr');
    expect(nextPrayer(days, new Date('2030-01-01'))).toBeNull();
    expect(currentWindow(days, new Date('2000-01-01'))).toBeNull();
  });
  it('prière passée non validée = « pas prié », sans cumul (cas 2.8)', () => {
    const dh = days[0]!.windows[1]!;
    expect(displayedStatus(null, dh, new Date(dh.end.getTime() + 1))).toBe(0);
    expect(displayedStatus(null, dh, new Date(dh.start.getTime() + 1))).toBeNull();
  });
  it('fusion par case entre 2 appareils : la validation la plus récente gagne', () => {
    const t1 = new Date('2026-12-08T10:00:00Z');
    const t2 = new Date('2026-12-08T11:00:00Z');
    let a = emptyPrayerDay('2026-12-08', t1);
    let b = emptyPrayerDay('2026-12-08', t1);
    a = setPrayer(a, 'fajr', 3, t1);
    b = setPrayer(b, 'fajr', 1, t2); // correction plus récente sur l'appareil B
    b = setPrayer(b, 'dhuhr', 2, t1, true);
    a = setPrayer(a, 'asr', 3, t2);
    const m = mergePrayerDay(a, b)!;
    expect(m.statuses).toEqual([1, 2, 3, null, null]);
    expect(mergePrayerDay(b, a)!.statuses).toEqual([1, 2, 3, null, null]);
    expect(mergePrayerDay(null, b)).toBe(b);
    expect(mergePrayerDay(a, undefined)).toBe(a);
    expect(mergePrayerDay(null, null)).toBeNull();
    expect(b.jumuah).toBe(true);
  });
});

describe('L03 Qibla', () => {
  it.each([
    ['Paris', 48.8566, 2.3522, 119],
    ['Londres', 51.5074, -0.1278, 119],
    ['New York', 40.7128, -74.006, 58],
    ['Casablanca', 33.5731, -7.5898, 94],
    ['Jakarta', -6.2088, 106.8456, 295],
  ] as const)('%s ≈ %s°', (_c, lat, lon, expected) => {
    expect(Math.abs(qibla(lat, lon) - expected)).toBeLessThan(1.5);
  });
  it('« tourne de X° » sans magnétomètre', () => {
    expect(turnBy(0, 119)).toBe(119);
    expect(turnBy(300, 119)).toBe(179);
    expect(turnBy(100, 350)).toBe(-110);
    expect(turnBy(350, 10)).toBe(20);
  });
});
