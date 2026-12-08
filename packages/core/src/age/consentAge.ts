/** Âge minimal d'accès à l'app (SFG §4, Q06). */
export const MIN_AGE = 15;

/** Seuil appliqué si le pays est inconnu : le plus protecteur du RGPD art. 8. */
export const DEFAULT_CONSENT_AGE = 16;

/**
 * Table pays → âge du consentement numérique (RGPD art. 8 et équivalents).
 * Valeurs PROVISOIRES « à valider 🔍 » par le juriste / DPO (SFG V2) ; surchargeables par la config distante.
 */
export const CONSENT_AGE_BY_COUNTRY: Readonly<Record<string, number>> = {
  AT: 14, BE: 13, BG: 14, CH: 13, CY: 14, CZ: 15, DE: 16, DK: 13, EE: 13, ES: 14,
  FI: 13, FR: 15, GB: 13, GR: 15, HR: 16, HU: 16, IE: 16, IS: 13, IT: 14, LI: 16,
  LT: 14, LU: 16, LV: 13, MT: 13, NL: 16, NO: 13, PL: 16, PT: 13, RO: 16, SE: 13,
  SI: 15, SK: 16, US: 13, CA: 13,
};

export function normalizeCountry(country: string | null | undefined): string | null {
  if (!country) return null;
  const c = country.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : null;
}

export function consentAgeFor(
  country: string | null | undefined,
  overrides?: Readonly<Record<string, number>>,
): number {
  const c = normalizeCountry(country);
  if (!c) return DEFAULT_CONSENT_AGE;
  const value = overrides?.[c] ?? CONSENT_AGE_BY_COUNTRY[c];
  return value ?? DEFAULT_CONSENT_AGE;
}

/** Âge calculé à partir de l'année seule (on ne demande pas la date complète). */
export function ageFromBirthYear(birthYear: number, now: Date): number {
  return now.getUTCFullYear() - birthYear;
}

export function isValidBirthYear(birthYear: number, now: Date): boolean {
  return Number.isInteger(birthYear) && birthYear >= 1900 && birthYear <= now.getUTCFullYear();
}

export type AgeDecision =
  | { kind: 'refused'; age: number; threshold: number }
  | { kind: 'local_only_minor'; age: number; threshold: number }
  | { kind: 'allowed'; age: number; threshold: number };

/**
 * M1-F1 : < 15 ans → refus (S05) ; sous le seuil du pays → mode local forcé ; sinon → accès complet.
 * L'âge égal au seuil est autorisé (≥ seuil).
 */
export function evaluateAge(
  birthYear: number,
  country: string | null | undefined,
  now: Date,
  overrides?: Readonly<Record<string, number>>,
): AgeDecision {
  const age = ageFromBirthYear(birthYear, now);
  const threshold = consentAgeFor(country, overrides);
  if (age < MIN_AGE) return { kind: 'refused', age, threshold };
  if (age < threshold) return { kind: 'local_only_minor', age, threshold };
  return { kind: 'allowed', age, threshold };
}
