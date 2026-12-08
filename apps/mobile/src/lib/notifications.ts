/** Adaptateur NATIF des notifications locales (expo-notifications) : ≤ 64 programmées, actions « J'ai prié » / « +15 min ». */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import i18n from './i18n';
import { buildPlan } from './planner';
import { computeDays, currentWindow, dayKey, snooze, type NotificationKind, type PlannedNotification, type PrayerName } from '@irtiqa/core';
import { logNotification, markPrayer, useApp } from '../state/store';
import { now } from './time';

const CATEGORY = 'prayer';

export async function requestNotificationPermission(): Promise<boolean> {
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
}

export async function setupNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('prayers', { name: 'Prières', importance: Notifications.AndroidImportance.HIGH });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: 'prayed', buttonTitle: i18n.t('notif.prayed'), options: { opensAppToForeground: false } },
    { identifier: 'snooze', buttonTitle: i18n.t('notif.snooze'), options: { opensAppToForeground: false } },
  ]);
  responseSub?.remove();
  responseSub = Notifications.addNotificationResponseReceivedListener((r) => void onResponse(r));
}

let responseSub: Notifications.EventSubscription | null = null;

/** Actions M2-F3 : « J'ai prié ✔ » valide la prière du créneau en cours ; « +15 min » reprogramme ; ouverture journalisée (M9-F3). */
async function onResponse(r: Notifications.NotificationResponse): Promise<void> {
  const content = r.notification.request.content;
  const data = (content.data ?? {}) as { id?: string; kind?: NotificationKind; prayer?: PrayerName | null };
  const t = now();
  logNotification({ kind: data.kind ?? 'content', scheduled_at: new Date(r.notification.date).toISOString(), opened_at: t.toISOString(), ignored: false });
  if (r.actionIdentifier === 'prayed' && data.prayer) {
    const ps = useApp.getState().prayerSettings;
    if (ps.lat === null || ps.lon === null) return;
    const today = dayKey(t);
    const days = computeDays(dayKey(new Date(t.getTime() - 86_400_000)), 2, { lat: ps.lat, lon: ps.lon, method: ps.method, asr: ps.asr, customAngles: ps.customAngles });
    const w = currentWindow(days, t);
    if (w && w.name === data.prayer) markPrayer(w, dayKey(w.start) < today ? days[0]!.day : today);
  } else if (r.actionIdentifier === 'snooze' && data.id) {
    const s = snooze({ id: data.id, at: t, kind: data.kind ?? 'prayer', prayer: data.prayer ?? undefined, titleKey: '', bodyKey: '' }, t);
    await Notifications.scheduleNotificationAsync({
      identifier: s.id,
      content: { title: content.title ?? '', body: content.body ?? '', data: { ...data, id: s.id }, categoryIdentifier: CATEGORY },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: s.at, channelId: 'prayers' },
    });
  }
}

export function titleOf(n: PlannedNotification): { title: string; body: string } {
  const params = { ...n.params, name: n.prayer ? i18n.t(`prayer.${n.prayer}`) : '', n: n.params?.minutes ?? '' };
  return { title: i18n.t(n.titleKey, params), body: i18n.t(n.bodyKey, params) };
}

/** Reprogramme toute la fenêtre glissante (appelé à l'ouverture et après chaque changement de réglage). */
export async function reschedule(): Promise<number> {
  const items = buildPlan();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of items) {
    const { title, body } = titleOf(n);
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title, body, data: { id: n.id, kind: n.kind, prayer: n.prayer ?? null }, categoryIdentifier: n.kind === 'prayer' ? CATEGORY : undefined },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: 'prayers' },
    });
  }
  return items.length;
}

export function scheduledPreview(): PlannedNotification[] {
  return buildPlan();
}
