import { describe, expect, it } from 'vitest';
import { flattenKeys, isRtl, pickDefaultLocale, resources, SUPPORTED_LOCALES } from '../src';

const keysOf = (l: (typeof SUPPORTED_LOCALES)[number]) => flattenKeys(resources[l].translation).sort();

const placeholders = (s: string) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

const valueAt = (obj: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], obj);

describe('DoD-6 : complétude des clés i18n ar / fr / en', () => {
  const reference = keysOf('fr');

  it.each(['ar', 'en'] as const)('%s a exactement les mêmes clés que fr', (locale) => {
    expect(keysOf(locale)).toEqual(reference);
  });

  it.each(SUPPORTED_LOCALES)('%s : aucune valeur vide', (locale) => {
    for (const key of reference) {
      const v = valueAt(resources[locale].translation, key);
      expect(typeof v, `${locale}:${key}`).toBe('string');
      expect((v as string).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
    }
  });

  it.each(['ar', 'en'] as const)('%s : mêmes variables {{…}} que fr', (locale) => {
    for (const key of reference) {
      const ref = valueAt(resources.fr.translation, key) as string;
      const v = valueAt(resources[locale].translation, key) as string;
      expect(placeholders(v), `${locale}:${key}`).toEqual(placeholders(ref));
    }
  });
});

describe('locale', () => {
  it('arabe = RTL', () => {
    expect(isRtl('ar')).toBe(true);
    expect(isRtl('fr')).toBe(false);
  });
  it('langue du système si supportée, sinon anglais (M1-F1)', () => {
    expect(pickDefaultLocale(['fr-FR'])).toBe('fr');
    expect(pickDefaultLocale(['de-DE', 'ar-MA'])).toBe('ar');
    expect(pickDefaultLocale(['de-DE'])).toBe('en');
    expect(pickDefaultLocale([null, undefined])).toBe('en');
  });
});
