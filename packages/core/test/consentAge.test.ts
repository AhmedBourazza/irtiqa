import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONSENT_AGE,
  MIN_AGE,
  ageFromBirthYear,
  consentAgeFor,
  evaluateAge,
  isValidBirthYear,
  normalizeCountry,
} from '../src';

const NOW = new Date('2026-12-08T10:00:00Z');

describe('seuils d\'âge (M1-F1)', () => {
  it('âge minimal = 15', () => expect(MIN_AGE).toBe(15));

  it('< 15 ans → refus (cas 1.2 : 2012 = 14 ans)', () => {
    expect(evaluateAge(2012, 'FR', NOW)).toEqual({ kind: 'refused', age: 14, threshold: 15 });
  });

  it('= seuil du pays → accès complet (cas 1.3 : 2011, FR seuil 15)', () => {
    expect(evaluateAge(2011, 'FR', NOW)).toEqual({ kind: 'allowed', age: 15, threshold: 15 });
  });

  it('< seuil du pays → mode local forcé (cas 1.4 : 2011, DE seuil 16)', () => {
    expect(evaluateAge(2011, 'DE', NOW)).toEqual({ kind: 'local_only_minor', age: 15, threshold: 16 });
  });

  it('≥ seuil → accès complet', () => {
    expect(evaluateAge(2008, 'DE', NOW).kind).toBe('allowed');
    expect(evaluateAge(1990, null, NOW).kind).toBe('allowed');
  });

  it('pays inconnu ou invalide → seuil le plus protecteur (16)', () => {
    expect(consentAgeFor('ZZ')).toBe(DEFAULT_CONSENT_AGE);
    expect(consentAgeFor(undefined)).toBe(16);
    expect(consentAgeFor('France')).toBe(16);
    expect(evaluateAge(2011, 'ZZ', NOW).kind).toBe('local_only_minor');
  });

  it('les seuils sont entre 13 et 16 et surchargeables par la config distante', () => {
    expect(consentAgeFor('be')).toBe(13);
    expect(consentAgeFor('FR', { FR: 16 })).toBe(16);
    expect(evaluateAge(2011, 'FR', NOW, { FR: 16 }).kind).toBe('local_only_minor');
  });

  it('normalise le code pays', () => {
    expect(normalizeCountry(' fr ')).toBe('FR');
    expect(normalizeCountry('')).toBeNull();
    expect(normalizeCountry(null)).toBeNull();
  });

  it('calcule l\'âge à partir de l\'année et valide l\'année', () => {
    expect(ageFromBirthYear(2000, NOW)).toBe(26);
    expect(isValidBirthYear(2000, NOW)).toBe(true);
    expect(isValidBirthYear(1899, NOW)).toBe(false);
    expect(isValidBirthYear(2027, NOW)).toBe(false);
    expect(isValidBirthYear(2000.5, NOW)).toBe(false);
  });
});
