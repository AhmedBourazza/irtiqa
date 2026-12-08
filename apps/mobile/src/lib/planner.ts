/**
 * Plan de notifications (M9) calculé par `core/notifications.plan` à partir de l'état local.
 * Indépendant de la plateforme : l'adaptateur `notifications(.web).ts` programme ou affiche le résultat.
 */
import { computeDays, dayKey, fastsForDay, getFragilePrayers, plan, toHijri, type PlannedNotification } from '@irtiqa/core';
import { useApp } from '../state/store';
import { m4HasActiveStruggle } from '../features/struggles/selectors';
import { now } from './time';

export function buildPlan(): PlannedNotification[] {
  const s = useApp.getState();
  const p = s.practice;
  const ps = s.prayerSettings;
  if (!p || ps.lat === null || ps.lon === null) return [];
  const today = dayKey(now());
  const days = computeDays(today, 30, { lat: ps.lat, lon: ps.lon, method: ps.method, asr: ps.asr, customAngles: ps.customAngles });
  const fastingDays = days
    .map((d) => d.day)
    .filter((d) => fastsForDay(d, toHijri(d, s.settings.hijriOffset), p.level, s.settings.fastingOptIn, p.activeMode === 'pause').some((k) => k !== 'ramadan'));
  return plan({
    days,
    level: p.level,
    mode: p.activeMode,
    softStartPrayers: p.softStartPrayers,
    prefs: s.settings.notificationPrefs,
    fragile: getFragilePrayers(Object.values(s.prayerDays), today, p.level, 5),
    gender: s.profile?.gender ?? null,
    now: now(),
    shafWitr: p.objectives.shafWitr,
    struggleActive: m4HasActiveStruggle(),
    fastingDays,
    log: s.notifLog,
    lastOpenedAt: s.lastOpenedAt ? new Date(s.lastOpenedAt) : null,
  });
}
