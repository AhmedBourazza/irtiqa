/** Adaptateur WEB (aperçu) : aucune notification système ; le plan est calculé et exposé pour l'écran S26 et les tests. */
import i18n from './i18n';
import { buildPlan } from './planner';
import type { PlannedNotification } from '@irtiqa/core';

export async function requestNotificationPermission(): Promise<boolean> {
  return false;
}
export async function setupNotifications(): Promise<void> {}
export function titleOf(n: PlannedNotification): { title: string; body: string } {
  const params = { ...n.params, name: n.prayer ? i18n.t(`prayer.${n.prayer}`) : '', n: n.params?.minutes ?? '' };
  return { title: i18n.t(n.titleKey, params), body: i18n.t(n.bodyKey, params) };
}
export async function reschedule(): Promise<number> {
  const items = buildPlan();
  (globalThis as { __IRTIQA_PLAN__?: unknown }).__IRTIQA_PLAN__ = items.map((n) => ({ ...n, at: n.at.toISOString() }));
  return items.length;
}
export function scheduledPreview(): PlannedNotification[] {
  return buildPlan();
}
