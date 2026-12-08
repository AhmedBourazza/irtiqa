/**
 * Horloge de l'app. En développement uniquement, une date simulée peut être injectée (`irtiqa:debug.now`
 * dans le stockage web) pour les parcours Playwright déterministes. Jamais active en production.
 */
import { kv } from './kv';

export function now(): Date {
  if (__DEV__) {
    const forced = kv.get('debug.now');
    if (forced) {
      const base = JSON.parse(forced) as { at: string; setAt: number };
      return new Date(Date.parse(base.at) + (Date.now() - base.setAt));
    }
  }
  return new Date();
}

export const deviceTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function formatTime(d: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
}

export function formatDate(d: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
}
