/**
 * Recherche de ville hors ligne (M1-F4, S04) sur la base GeoNames `cities15000` embarquée.
 * Format compact généré par `tools/geonames/build.mjs` :
 * [geonameId, nom, nomAscii, nomArabe|"", codePays, lat, lon, fuseau, population]
 */
export type CityTuple = [number, string, string, string, string, number, number, string, number];

export interface City {
  id: number;
  name: string;
  asciiName: string;
  arabicName: string | null;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
  population: number;
}

export function toCity(t: CityTuple): City {
  return {
    id: t[0],
    name: t[1],
    asciiName: t[2],
    arabicName: t[3] || null,
    country: t[4],
    lat: t[5],
    lon: t[6],
    timezone: t[7],
    population: t[8],
  };
}

/** Minuscules, sans accents ni diacritiques arabes, alif/ya/ta marbuta unifiés. */
export function normalizeForSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .replace(/[-'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CityIndex {
  search(query: string, limit?: number): City[];
  size: number;
}

/** Index en mémoire : préfixe d'abord, puis « contient », triés par population. */
export function buildCityIndex(tuples: readonly CityTuple[]): CityIndex {
  const rows = tuples.map((t) => ({
    t,
    keys: [normalizeForSearch(t[1]), normalizeForSearch(t[2]), t[3] ? normalizeForSearch(t[3]) : ''].filter(Boolean),
  }));
  return {
    size: rows.length,
    search(query: string, limit = 20): City[] {
      const q = normalizeForSearch(query);
      if (q.length < 2) return [];
      const prefix: typeof rows = [];
      const contains: typeof rows = [];
      for (const r of rows) {
        if (r.keys.some((k) => k.startsWith(q))) prefix.push(r);
        else if (r.keys.some((k) => k.includes(q))) contains.push(r);
      }
      const byPop = (a: (typeof rows)[number], b: (typeof rows)[number]) => b.t[8] - a.t[8];
      return [...prefix.sort(byPop), ...contains.sort(byPop)].slice(0, limit).map((r) => toCity(r.t));
    },
  };
}

/** Arrondi des coordonnées à ~1 km avant toute synchronisation (`prayer_settings`, C1). */
export function roundCoord(v: number): number {
  return Math.round(v * 100) / 100;
}
