import type { Level } from '../types';
import { STATUS, PRAYERS, prayerIndex, type ActiveMode, type DayTimes, type PrayerDayRow, type PrayerName, isSuccess } from '../prayer/prayer';
import { addDays, diffDays, type DayKey } from '../time/days';

/**
 * L07 — `core/notifications` : notifications LOCALES uniquement (Q-T16), plafonds par profil (M9-F1),
 * prières fragiles (M5-F5, règle simple I-12), réduction automatique (M9-F3), libellés neutres.
 */
export type NotificationKind = 'prayer' | 'goal' | 'shaf_witr' | 'dhikr' | 'struggle' | 'content' | 'fasting' | 'gentle_return';

export interface PlannedNotification {
  id: string;
  at: Date;
  kind: NotificationKind;
  prayer?: PrayerName;
  /** Clé i18n : jamais de nom de lutte ni de contenu sensible (libellés neutres). */
  titleKey: string;
  bodyKey: string;
  params?: Record<string, string | number>;
}

export const REMINDER_OFFSETS = [5, 10, 15, 30] as const;
export type ReminderOffset = (typeof REMINDER_OFFSETS)[number];

/** Plafond iOS des notifications locales planifiées (fenêtre glissante). */
export const MAX_SCHEDULED = 64;

/** Plafond quotidien TOUT COMPRIS : Débutant 3 (Q30) ; Intermédiaire 5 prières + 1 objectif ; Avancé complet (+ Shaf'/Witr, dhikr, jeûne). */
export function dailyCap(level: Level): number {
  return level === 'beginner' ? 3 : level === 'intermediate' ? 6 : 9;
}

export interface NotificationPrefs {
  enabled: boolean;
  offsetMin: ReminderOffset;
  /** Prières choisies par l'utilisateur (sinon prières fragiles calculées). */
  chosenPrayers?: PrayerName[] | null;
  jumuahReminder: boolean;
  /** M3-F5 : moments de rappel doux de dhikr (« HH:MM »). */
  dhikrTimes: string[];
  /** Mes défis : rappel neutre « Ton défi du jour 💪 ». */
  struggleReminder: boolean;
  /** M7-F3 : rappels de jeûnes recommandés (opt-in). */
  fastingReminders: boolean;
  /** Contenu (M9-F4) : heure du message du jour. */
  contentTime: string | null;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  enabled: true,
  offsetMin: 10,
  chosenPrayers: null,
  jumuahReminder: false,
  dhikrTimes: [],
  struggleReminder: false,
  fastingReminders: false,
  contentTime: null,
};

/** Ordre par défaut des prières fragiles (sans historique). Provisoire. */
const DEFAULT_FRAGILE: readonly PrayerName[] = ['fajr', 'asr', 'isha', 'dhuhr', 'maghrib'];

/** M5-F5 (règle simple I-12) : prières triées de la plus manquée à la moins manquée sur 14 jours. */
export function getFragilePrayers(history: readonly PrayerDayRow[], today: DayKey, level: Level, n = 5): PrayerName[] {
  const misses = new Map<PrayerName, number>(PRAYERS.map((p) => [p, 0]));
  for (const row of history) {
    const age = diffDays(row.day, today);
    if (age <= 0 || age > 14) continue;
    PRAYERS.forEach((p, i) => {
      const s = row.statuses[i] ?? STATUS.NOT_PRAYED;
      const o = isSuccess(s, level);
      if (o === 'fail' || o === 'partial') misses.set(p, misses.get(p)! + (o === 'fail' ? 1 : 0.5));
    });
  }
  return [...PRAYERS]
    .sort((a, b) => misses.get(b)! - misses.get(a)! || DEFAULT_FRAGILE.indexOf(a) - DEFAULT_FRAGILE.indexOf(b))
    .slice(0, n);
}

export interface NotificationLogEntry {
  kind: NotificationKind;
  scheduled_at: string;
  opened_at: string | null;
  ignored: boolean;
}

/**
 * M9-F3 : réduction automatique. 5 notifications d'un même type ignorées d'affilée → fréquence ÷ 2.
 * 3 jours sans ouverture → pause du contenu, un seul message doux au 7e jour.
 * Les rappels de prière ne sont JAMAIS réduits.
 */
export function reductionState(log: readonly NotificationLogEntry[], lastOpenedAt: Date | null, now: Date): {
  halved: Set<NotificationKind>;
  contentPaused: boolean;
  gentleReturnDue: boolean;
} {
  const halved = new Set<NotificationKind>();
  const byKind = new Map<NotificationKind, NotificationLogEntry[]>();
  for (const e of [...log].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))) {
    if (!byKind.has(e.kind)) byKind.set(e.kind, []);
    byKind.get(e.kind)!.push(e);
  }
  for (const [kind, entries] of byKind) {
    if (kind === 'prayer') continue;
    const last5 = entries.slice(-5);
    if (last5.length === 5 && last5.every((e) => e.ignored && !e.opened_at)) halved.add(kind);
  }
  const daysAway = lastOpenedAt ? (now.getTime() - lastOpenedAt.getTime()) / 86_400_000 : 0;
  return { halved, contentPaused: daysAway >= 3, gentleReturnDue: daysAway >= 3 && daysAway < 8 };
}

export interface PlanInput {
  days: readonly DayTimes[];
  level: Level;
  mode: ActiveMode;
  softStartPrayers: readonly number[];
  prefs: NotificationPrefs;
  fragile: readonly PrayerName[];
  gender: 'brother' | 'sister' | null;
  now: Date;
  shafWitr: boolean;
  struggleActive: boolean;
  /** Jours de jeûne recommandés à rappeler (déjà filtrés par profil, M7-F3). */
  fastingDays?: readonly DayKey[];
  log?: readonly NotificationLogEntry[];
  lastOpenedAt?: Date | null;
}

const atTime = (day: DayKey, hhmm: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y!, m! - 1, d!, h, min);
};

/**
 * Plan des notifications locales sur la fenêtre glissante. Garanties :
 * - Pause : aucune notification ;
 * - plafond quotidien tout compris (Débutant ≤ 3), jamais de rappel surérogatoire pour un Débutant ;
 * - ≤ 64 au total ; rappels de prière prioritaires et jamais réduits.
 */
export function plan(input: PlanInput): PlannedNotification[] {
  const { days, level, mode, prefs, now } = input;
  if (mode === 'pause' || !prefs.enabled) return [];
  const cap = dailyCap(level);
  const red = reductionState(input.log ?? [], input.lastOpenedAt ?? null, now);
  const out: PlannedNotification[] = [];

  for (const d of days) {
    const dayOut: PlannedNotification[] = [];
    // 1. Prières : soft start → prières choisies ; Débutant → prières fragiles ; sinon les 5.
    let targets: PrayerName[];
    if (prefs.chosenPrayers && prefs.chosenPrayers.length) targets = [...prefs.chosenPrayers];
    else if (input.softStartPrayers.length > 0 && input.softStartPrayers.length < 5) targets = input.softStartPrayers.map((i) => PRAYERS[i]!);
    else if (level === 'beginner') targets = [...input.fragile];
    else targets = [...PRAYERS];
    if (level === 'beginner') targets = targets.slice(0, cap);
    for (const w of d.windows) {
      if (!targets.includes(w.name)) continue;
      const jumuah = w.jumuah && prefs.jumuahReminder && input.gender === 'brother';
      dayOut.push({
        id: `prayer-${d.day}-${w.name}`,
        at: new Date(w.start.getTime() - prefs.offsetMin * 60_000),
        kind: 'prayer',
        prayer: w.name,
        titleKey: jumuah ? 'notif.jumuahTitle' : 'notif.prayerTitle',
        bodyKey: 'notif.prayerBody',
        params: { prayer: w.name, minutes: prefs.offsetMin },
      });
    }
    // 2. Rappel d'objectif (Intermédiaire, Avancé) : 1 par jour, l'après-midi
    if (level !== 'beginner') {
      const asr = d.windows[prayerIndex('asr')]!;
      dayOut.push({ id: `goal-${d.day}`, at: new Date(asr.start.getTime() + 60 * 60_000), kind: 'goal', titleKey: 'notif.goalTitle', bodyKey: 'notif.goalBody' });
    }
    // 3. Shaf' et Witr : Avancé uniquement (jamais Débutant, M10-F5)
    if (level === 'advanced' && input.shafWitr) {
      const isha = d.windows[prayerIndex('isha')]!;
      dayOut.push({ id: `shafwitr-${d.day}`, at: new Date(isha.start.getTime() + 45 * 60_000), kind: 'shaf_witr', titleKey: 'notif.shafWitrTitle', bodyKey: 'notif.shafWitrBody' });
    }
    // 4. Dhikr doux (M3-F5), compté dans le plafond
    for (const t of prefs.dhikrTimes) {
      if (red.halved.has('dhikr') && diffDays(days[0]!.day, d.day) % 2 === 1) continue;
      dayOut.push({ id: `dhikr-${d.day}-${t}`, at: atTime(d.day, t), kind: 'dhikr', titleKey: 'notif.dhikrTitle', bodyKey: 'notif.dhikrBody' });
    }
    // 5. Jeûne recommandé (veille au soir), compté dans le plafond
    if (prefs.fastingReminders && input.fastingDays?.includes(addDays(d.day, 1)) && level !== 'beginner') {
      dayOut.push({ id: `fasting-${d.day}`, at: atTime(d.day, '20:30'), kind: 'fasting', titleKey: 'notif.fastingTitle', bodyKey: 'notif.fastingBody' });
    }
    // 6. Défi : libellé neutre « Ton défi du jour 💪 »
    if (input.struggleActive && prefs.struggleReminder) {
      dayOut.push({ id: `struggle-${d.day}`, at: atTime(d.day, '21:00'), kind: 'struggle', titleKey: 'notif.struggleTitle', bodyKey: 'notif.struggleBody' });
    }
    // 7. Contenu (M9-F4) avec réduction automatique (M9-F3)
    if (prefs.contentTime && !red.contentPaused && !(red.halved.has('content') && diffDays(days[0]!.day, d.day) % 2 === 1)) {
      dayOut.push({ id: `content-${d.day}`, at: atTime(d.day, prefs.contentTime), kind: 'content', titleKey: 'notif.contentTitle', bodyKey: 'notif.contentBody' });
    }

    // Plafond quotidien : les prières passent en premier, le reste dans l'ordre d'arrivée
    const prayersFirst = [...dayOut.filter((n) => n.kind === 'prayer'), ...dayOut.filter((n) => n.kind !== 'prayer')];
    out.push(...prayersFirst.slice(0, cap));
  }

  // Message doux unique au retour (M9-F3)
  if (red.gentleReturnDue && prefs.contentTime && days[0]) {
    out.push({ id: `gentle-${days[0].day}`, at: atTime(days[0].day, prefs.contentTime), kind: 'gentle_return', titleKey: 'notif.gentleTitle', bodyKey: 'notif.gentleBody' });
  }

  return out
    .filter((n) => n.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}

/** M3-F5 : un rappel doux supplémentaire tient-il dans le plafond quotidien ? */
export function canAddDhikrReminder(level: Level, prayerRemindersPerDay: number, existingDhikr: number): boolean {
  return prayerRemindersPerDay + existingDhikr + 1 <= dailyCap(level);
}

/** Action « Rappelle-moi dans 15 min ». */
export function snooze(n: PlannedNotification, now: Date): PlannedNotification {
  return { ...n, id: `${n.id}-snooze-${now.getTime()}`, at: new Date(now.getTime() + 15 * 60_000) };
}
