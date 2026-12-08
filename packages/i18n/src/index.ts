import ar from './locales/ar.json';
import en from './locales/en.json';
import fr from './locales/fr.json';

export const SUPPORTED_LOCALES = ['ar', 'fr', 'en'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const resources = {
  ar: { translation: ar },
  fr: { translation: fr },
  en: { translation: en },
} as const;

export const RTL_LOCALES: ReadonlySet<SupportedLocale> = new Set(['ar']);

export function isRtl(locale: string): boolean {
  return RTL_LOCALES.has(locale as SupportedLocale);
}

/** M1-F1 : langue du système si supportée, sinon anglais. */
export function pickDefaultLocale(systemLanguageCodes: readonly (string | null | undefined)[]): SupportedLocale {
  for (const code of systemLanguageCodes) {
    const c = code?.slice(0, 2).toLowerCase();
    if (c && (SUPPORTED_LOCALES as readonly string[]).includes(c)) return c as SupportedLocale;
  }
  return 'en';
}

/** Aplati un objet de traduction en clés pointées (`a.b.c`). */
export function flattenKeys(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    flattenKeys(v, prefix ? `${prefix}.${k}` : k),
  );
}

export type TranslationKeys = typeof fr;
