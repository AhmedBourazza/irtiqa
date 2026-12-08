/** Méthodes de calcul d'adhan-js (M2-F2). */
export type CalcMethod =
  | 'MuslimWorldLeague'
  | 'Egyptian'
  | 'Karachi'
  | 'UmmAlQura'
  | 'Dubai'
  | 'MoonsightingCommittee'
  | 'NorthAmerica'
  | 'Kuwait'
  | 'Qatar'
  | 'Singapore'
  | 'Tehran'
  | 'Turkey'
  | 'Other';

export type AsrMadhab = 'shafi' | 'hanafi';

export const DEFAULT_METHOD: CalcMethod = 'MuslimWorldLeague';

/**
 * Table pays → méthode, PROVISOIRE « à valider 🔍 » (SFG V0 / V1, notamment pour la France).
 * MWL si le pays n'est pas dans la table (M2-F2). Surchargeable par la config distante (T-02).
 */
export const METHOD_BY_COUNTRY: Readonly<Record<string, CalcMethod>> = {
  SA: 'UmmAlQura', YE: 'UmmAlQura',
  AE: 'Dubai', QA: 'Qatar', KW: 'Kuwait',
  EG: 'Egyptian', DZ: 'Egyptian', LY: 'Egyptian', SD: 'Egyptian', SY: 'Egyptian', LB: 'Egyptian', IQ: 'Egyptian', MA: 'MuslimWorldLeague', TN: 'MuslimWorldLeague',
  PK: 'Karachi', IN: 'Karachi', BD: 'Karachi', AF: 'Karachi',
  US: 'NorthAmerica', CA: 'NorthAmerica',
  GB: 'MoonsightingCommittee',
  TR: 'Turkey',
  SG: 'Singapore', MY: 'Singapore', ID: 'Singapore',
  IR: 'Tehran',
  FR: 'MuslimWorldLeague', BE: 'MuslimWorldLeague', CH: 'MuslimWorldLeague', DE: 'MuslimWorldLeague',
};

export function defaultMethodFor(
  country: string | null | undefined,
  overrides?: Readonly<Record<string, CalcMethod>>,
): CalcMethod {
  if (!country) return DEFAULT_METHOD;
  const c = country.toUpperCase();
  return overrides?.[c] ?? METHOD_BY_COUNTRY[c] ?? DEFAULT_METHOD;
}
