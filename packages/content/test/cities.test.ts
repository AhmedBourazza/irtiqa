import { describe, expect, it } from 'vitest';
import { buildCityIndex, normalizeForSearch, roundCoord, type CityTuple } from '../src/cities';
import data from '../data/cities15000.json';

const sample: CityTuple[] = [
  [2996944, 'Lyon', 'Lyon', 'ليون', 'FR', 45.748, 4.847, 'Europe/Paris', 522969],
  [2988507, 'Paris', 'Paris', 'باريس', 'FR', 48.853, 2.349, 'Europe/Paris', 2138551],
  [2992166, 'Montélimar', 'Montelimar', '', 'FR', 44.558, 4.751, 'Europe/Paris', 39000],
  [1, 'Lamontagne', 'Lamontagne', '', 'FR', 45.0, 4.0, 'Europe/Paris', 5000000],
  [2553604, 'Casablanca', 'Casablanca', 'الدار البيضاء', 'MA', 33.589, -7.604, 'Africa/Casablanca', 3144909],
];

describe('recherche de ville hors ligne (M1-F4, S04)', () => {
  const idx = buildCityIndex(sample);

  it('trouve « Lyon » (cas 1.9)', () => {
    expect(idx.search('lyon')[0]).toMatchObject({ name: 'Lyon', country: 'FR' });
  });
  it('insensible aux accents', () => {
    expect(idx.search('montelimar')[0]?.name).toBe('Montélimar');
    expect(idx.search('Montélimar')[0]?.name).toBe('Montélimar');
  });
  it('recherche en arabe', () => {
    expect(idx.search('الدار')[0]?.name).toBe('Casablanca');
  });
  it('préfixe avant « contient », puis population', () => {
    expect(idx.search('ar').map((c) => c.name)).toEqual(['Paris', 'Montélimar']);
    expect(idx.search('mont').map((c) => c.name)).toEqual(['Montélimar', 'Lamontagne']);
    expect(idx.search('l')).toEqual([]);
  });
  it('normalise et arrondit', () => {
    expect(normalizeForSearch("Saint-Étienne")).toBe('saint etienne');
    expect(normalizeForSearch('مَدِينَة')).toBe('مدينه');
    expect(roundCoord(45.74846)).toBe(45.75);
  });

  it('la base embarquée cities15000 contient Lyon, Paris, Casablanca, La Mecque', () => {
    const full = buildCityIndex(data as CityTuple[]);
    expect(full.size).toBeGreaterThan(20000);
    expect(full.search('Lyon')[0]).toMatchObject({ name: 'Lyon', country: 'FR' });
    expect(full.search('Casablanca')[0]?.country).toBe('MA');
    expect(full.search('Makkah')[0]?.country).toBe('SA');
    expect(full.search('مكة')[0]?.name).toBe('Makkah');
  });
});
