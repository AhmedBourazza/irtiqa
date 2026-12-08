/** Recherche de ville HORS LIGNE (S04) : GeoNames cities15000 embarqué, index construit à la demande. */
import { buildCityIndex, type City, type CityIndex, type CityTuple } from '@irtiqa/content';

let index: CityIndex | null = null;
export function searchCities(q: string, limit = 20): City[] {
  if (q.trim().length < 2) return [];
  if (!index) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const data = require('@irtiqa/content/data/cities15000.json') as { cities: CityTuple[] } | CityTuple[];
    index = buildCityIndex(Array.isArray(data) ? data : data.cities);
  }
  return index.search(q, limit);
}

/** Ville la plus proche (après une localisation approximative). */
export function nearestCity(lat: number, lon: number): City | null {
  searchCities('pa', 1);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const data = require('@irtiqa/content/data/cities15000.json') as { cities: CityTuple[] } | CityTuple[];
  const rows = Array.isArray(data) ? data : data.cities;
  let best: CityTuple | null = null;
  let bd = Infinity;
  for (const t of rows) {
    const d = (t[5] - lat) ** 2 + ((t[6] - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best ? { id: best[0], name: best[1], asciiName: best[2], arabicName: best[3] || null, country: best[4], lat: best[5], lon: best[6], timezone: best[7], population: best[8] } : null;
}

const arabicById = new Map<number, string | null>();
/** Nom arabe d'une ville (GeoNames) à partir de son identifiant ; null si absent. */
export function arabicCityName(id: number | null | undefined): string | null {
  if (id == null) return null;
  if (arabicById.has(id)) return arabicById.get(id)!;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const data = require('@irtiqa/content/data/cities15000.json') as { cities: CityTuple[] } | CityTuple[];
  const rows = Array.isArray(data) ? data : data.cities;
  const row = rows.find((t) => t[0] === id);
  const name = row?.[3] || null;
  arabicById.set(id, name);
  return name;
}
