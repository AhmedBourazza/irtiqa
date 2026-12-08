#!/usr/bin/env node
/**
 * Jeux de référence d'horaires (Phase 2) obtenus auprès d'une implémentation INDÉPENDANTE (api.aladhan.com),
 * 6 villes × 3 méthodes × 2 dates. Sortie : packages/core/test/fixtures/prayer-times.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cities = [
  { name: 'Paris', lat: 48.8566, lon: 2.3522, tz: 'Europe/Paris' },
  { name: 'Casablanca', lat: 33.5731, lon: -7.5898, tz: 'Africa/Casablanca' },
  { name: 'Riyadh', lat: 24.7136, lon: 46.6753, tz: 'Asia/Riyadh' },
  { name: 'Cairo', lat: 30.0444, lon: 31.2357, tz: 'Africa/Cairo' },
  { name: 'NewYork', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
  { name: 'Jakarta', lat: -6.2088, lon: 106.8456, tz: 'Asia/Jakarta' },
];
const methods = { MuslimWorldLeague: 3, UmmAlQura: 4, Egyptian: 5 };
const dates = ['08-12-2026', '20-03-2026'];
const out = [];
for (const c of cities) {
  for (const [method, id] of Object.entries(methods)) {
    for (const date of dates) {
      const url = `https://api.aladhan.com/v1/timings/${date}?latitude=${c.lat}&longitude=${c.lon}&method=${id}&school=0&timezonestring=UTC&latitudeAdjustmentMethod=${c.lat > 48 ? 2 : 1}`;
      let res;
      for (let k = 0; k < 8; k++) {
        await new Promise((r) => setTimeout(r, 1500 * (k + 1)));
        res = await fetch(url);
        if (res.status !== 429) break;
      }
      if (!res.ok) throw new Error(`${url} → ${res.status}`);
      const t = (await res.json()).data.timings;
      const [d, m, y] = date.split('-');
      out.push({ city: c.name, lat: c.lat, lon: c.lon, tz: c.tz, method, day: `${y}-${m}-${d}`,
        times: { fajr: t.Fajr, sunrise: t.Sunrise, dhuhr: t.Dhuhr, asr: t.Asr, maghrib: t.Maghrib, isha: t.Isha } });
    }
  }
}
const dir = join(root, 'packages', 'core', 'test', 'fixtures');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'prayer-times.json'), JSON.stringify({ source: 'api.aladhan.com (référence indépendante), heures UTC, latitudeAdjustmentMethod = 2 (1/7 de nuit) au-delà de 48° sinon 1 (milieu de nuit), comme HighLatitudeRule.recommended', cases: out }, null, 1));
console.log(`${out.length} cas`);
