import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
  Qibla,
  SunnahTimes,
} from 'adhan';
import type { Level } from '../types';
import { addDays, dayStart, weekday, type DayKey } from '../time/days';
import type { AsrMadhab, CalcMethod } from './methods';

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export const PRAYERS: readonly PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export const prayerIndex = (p: PrayerName): number => PRAYERS.indexOf(p);

/**
 * Statuts (Spec §3, I-08) : 0 pas prié · 1 en retard · 2 dans le temps · 3 début du temps · 4 regroupée · 5 pause · null non renseigné.
 * Il n'existe AUCUN compteur de prières dues (M2-F6).
 */
export const STATUS = { NOT_PRAYED: 0, LATE: 1, IN_TIME: 2, START_OF_TIME: 3, COMBINED: 4, PAUSE: 5 } as const;
export type PrayerStatus = 0 | 1 | 2 | 3 | 4 | 5;

export type ActiveMode = 'none' | 'travel' | 'pause' | 'exams';

export interface PrayerSettingsInput {
  lat: number;
  lon: number;
  method: CalcMethod;
  asr: AsrMadhab;
  customAngles?: { fajr: number; isha: number } | null;
}

export interface PrayerWindow {
  name: PrayerName;
  start: Date;
  end: Date;
  /** Rappel doux : jaunissement (Asr), milieu de la nuit (Isha). */
  softEnd: Date | null;
  /** Vendredi : Dhuhr = « Jumu'ah / Dhuhr ». */
  jumuah: boolean;
}

export interface DayTimes {
  day: DayKey;
  sunrise: Date;
  windows: PrayerWindow[];
  isFriday: boolean;
  /** Non nul si les horaires viennent d'une latitude de repli (nuit/jour polaire) : afficher un avertissement. */
  fallbackLat: number | null;
}

/** Minutes avant Maghrib marquant le jaunissement (rappel doux d'Asr). Valeur PROVISOIRE « à valider 🔍 ». */
export const ASR_YELLOWING_MINUTES = 20;

function params(s: PrayerSettingsInput): CalculationParameters {
  let p: CalculationParameters;
  if (s.method === 'Other') {
    p = CalculationMethod.Other();
    p.fajrAngle = s.customAngles?.fajr ?? 18;
    p.ishaAngle = s.customAngles?.isha ?? 17;
  } else {
    const factory = (CalculationMethod as unknown as Record<string, () => CalculationParameters>)[s.method];
    p = factory ? factory() : CalculationMethod.MuslimWorldLeague();
    if (s.customAngles) {
      p.fajrAngle = s.customAngles.fajr;
      p.ishaAngle = s.customAngles.isha;
    }
  }
  p.madhab = s.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  p.highLatitudeRule = HighLatitudeRule.recommended(new Coordinates(s.lat, s.lon));
  return p;
}

const valid = (t: PrayerTimes): boolean =>
  [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].every((d) => d instanceof Date && !Number.isNaN(d.getTime()));

/** Latitudes de repli quand le soleil ne se lève/couche pas (jour ou nuit polaire) : « latitude valide la plus proche » 🔍 (Q15). */
export const FALLBACK_LATITUDES = [65, 60, 55, 48.5] as const;

function times(day: DayKey, s: PrayerSettingsInput): { t: PrayerTimes; fallbackLat: number | null } {
  const t = new PrayerTimes(new Coordinates(s.lat, s.lon), dayStart(day), params(s));
  if (valid(t)) return { t, fallbackLat: null };
  const sign = s.lat < 0 ? -1 : 1;
  for (const lat of FALLBACK_LATITUDES) {
    if (lat >= Math.abs(s.lat)) continue;
    const alt = { ...s, lat: sign * lat };
    const f = new PrayerTimes(new Coordinates(alt.lat, s.lon), dayStart(day), params(alt));
    if (valid(f)) return { t: f, fallbackLat: alt.lat };
  }
  /* c8 ignore next */
  throw new Error(`prayer times unavailable for ${day}`);
}

/** L01 — horaires et créneaux d'un jour local, hors ligne (M2-F1). Fins : Fajr→lever, Dhuhr→Asr, Asr→Maghrib, Maghrib→Isha, Isha→Fajr du lendemain. */
export function computeDay(day: DayKey, s: PrayerSettingsInput): DayTimes {
  const { t, fallbackLat } = times(day, s);
  const { t: next } = times(addDays(day, 1), s);
  const sunnah = new SunnahTimes(t);
  const isFriday = weekday(day) === 5;
  const yellowing = new Date(t.maghrib.getTime() - ASR_YELLOWING_MINUTES * 60_000);
  return {
    day,
    sunrise: t.sunrise,
    isFriday,
    fallbackLat,
    windows: [
      { name: 'fajr', start: t.fajr, end: t.sunrise, softEnd: null, jumuah: false },
      { name: 'dhuhr', start: t.dhuhr, end: t.asr, softEnd: null, jumuah: isFriday },
      { name: 'asr', start: t.asr, end: t.maghrib, softEnd: yellowing, jumuah: false },
      { name: 'maghrib', start: t.maghrib, end: t.isha, softEnd: null, jumuah: false },
      { name: 'isha', start: t.isha, end: next.fajr, softEnd: sunnah.middleOfTheNight, jumuah: false },
    ],
  };
}

/** Précalcul de N jours (30 par défaut). */
export function computeDays(from: DayKey, n: number, s: PrayerSettingsInput): DayTimes[] {
  return Array.from({ length: n }, (_, i) => computeDay(addDays(from, i), s));
}

/** Prochaine prière à partir de `now` (compte à rebours M2-F7). */
export function nextPrayer(days: readonly DayTimes[], now: Date): PrayerWindow | null {
  for (const d of days) for (const w of d.windows) if (w.start.getTime() > now.getTime()) return w;
  return null;
}

/** Prière dont le créneau est en cours. */
export function currentWindow(days: readonly DayTimes[], now: Date): PrayerWindow | null {
  for (const d of days) for (const w of d.windows) if (w.start <= now && now < w.end) return w;
  return null;
}

export interface StatusOptions {
  mode?: ActiveMode;
  /** Mode Voyage : prière regroupée déclarée (Dhuhr+Asr, Maghrib+Isha). */
  combined?: boolean;
  /** Minutes « début du temps » (config distante, 30 par défaut, provisoire 🔍). */
  startOfTimeMinutes?: number;
}

/**
 * L02 — statut déduit, jamais saisi (M2-F4, F11, F12).
 * `validatedAt` dans les N premières minutes → 3 ; avant la fin du créneau → 2 ; après → 1.
 * Renvoie null si la validation précède le début du créneau (impossible).
 */
export function computeStatus(w: PrayerWindow, validatedAt: Date, opts: StatusOptions = {}): PrayerStatus | null {
  if (opts.mode === 'pause') return STATUS.PAUSE;
  const t = validatedAt.getTime();
  if (t < w.start.getTime()) return null;
  if (opts.mode === 'travel' && opts.combined) return STATUS.COMBINED;
  const startLimit = w.start.getTime() + (opts.startOfTimeMinutes ?? 30) * 60_000;
  if (t < startLimit && t < w.end.getTime()) return STATUS.START_OF_TIME;
  if (t < w.end.getTime()) return STATUS.IN_TIME;
  return STATUS.LATE;
}

export type Outcome = 'success' | 'partial' | 'fail' | 'neutral' | 'unknown';

/**
 * Réussite selon le niveau (Architecture §3.4) :
 * Débutant : 2, 3 (et 4) ; Intermédiaire / Avancé : 3, 4 (2 = partielle). Jumu'ah = réussite. Pause = neutre.
 */
export function isSuccess(status: PrayerStatus | null | undefined, level: Level, jumuah = false): Outcome {
  if (status === null || status === undefined) return 'unknown';
  if (status === STATUS.PAUSE) return 'neutral';
  if (jumuah) return 'success';
  if (status === STATUS.START_OF_TIME || status === STATUS.COMBINED) return 'success';
  if (status === STATUS.IN_TIME) return level === 'beginner' ? 'success' : 'partial';
  return 'fail';
}

/** L03 — angle de la Qibla depuis le nord vrai (degrés). */
export function qibla(lat: number, lon: number): number {
  return Qibla(new Coordinates(lat, lon));
}

/** Aide « tourne de X° » sans magnétomètre : écart signé le plus court entre le cap et la Qibla. */
export function turnBy(heading: number, qiblaAngle: number): number {
  let d = (qiblaAngle - heading) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return Math.round(d);
}

/** Une ligne par jour (Spec §3). */
export interface PrayerDayRow {
  day: DayKey;
  statuses: (PrayerStatus | null)[];
  validated_at: (string | null)[];
  jumuah: boolean;
  shaf_witr: boolean | null;
  updated_at: string;
}

export function emptyPrayerDay(day: DayKey, now: Date): PrayerDayRow {
  return { day, statuses: [null, null, null, null, null], validated_at: [null, null, null, null, null], jumuah: false, shaf_witr: null, updated_at: now.toISOString() };
}

/** Enregistre (ou corrige, M2-F4 appui long) une validation dans la ligne du jour. */
export function setPrayer(row: PrayerDayRow, p: PrayerName, status: PrayerStatus | null, now: Date, jumuah?: boolean): PrayerDayRow {
  const i = prayerIndex(p);
  const statuses = [...row.statuses];
  const validated = [...row.validated_at];
  statuses[i] = status;
  validated[i] = now.toISOString();
  return { ...row, statuses, validated_at: validated, jumuah: p === 'dhuhr' && jumuah !== undefined ? jumuah : row.jumuah, updated_at: now.toISOString() };
}

/** Fusion PAR CASE (sync) : pour chaque prière, la validation la plus récente gagne. */
export function mergePrayerDay(a: PrayerDayRow | null | undefined, b: PrayerDayRow | null | undefined): PrayerDayRow | null {
  if (!a) return b ?? null;
  if (!b) return a;
  const statuses: (PrayerStatus | null)[] = [];
  const validated: (string | null)[] = [];
  for (let i = 0; i < 5; i++) {
    const ta = a.validated_at[i] ? Date.parse(a.validated_at[i]!) : -Infinity;
    const tb = b.validated_at[i] ? Date.parse(b.validated_at[i]!) : -Infinity;
    const useB = tb > ta;
    statuses.push(useB ? b.statuses[i] ?? null : a.statuses[i] ?? null);
    validated.push(useB ? b.validated_at[i] ?? null : a.validated_at[i] ?? null);
  }
  const newer = Date.parse(b.updated_at) > Date.parse(a.updated_at) ? b : a;
  return {
    day: a.day,
    statuses,
    validated_at: validated,
    jumuah: newer.jumuah,
    shaf_witr: newer.shaf_witr,
    updated_at: newer.updated_at,
  };
}

/** Statut affiché d'une prière passée non renseignée : « pas prié » (0), sans aucun cumul. */
export function displayedStatus(row: PrayerDayRow | null, w: PrayerWindow, now: Date): PrayerStatus | null {
  const s = row?.statuses[prayerIndex(w.name)] ?? null;
  if (s !== null) return s;
  return now >= w.end ? STATUS.NOT_PRAYED : null;
}
