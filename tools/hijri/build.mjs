#!/usr/bin/env node
/**
 * Table de repli Umm al-Qura (M7-F1) : débuts des mois hégiriens 1440 → 1480, générés depuis ICU (Node, full-icu).
 * Utilisée par l'app si Hermes ne supporte pas `Intl` `islamic-umalqura`.
 * Sortie : packages/core/src/calendar/hijriTable.ts
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
const pad = (n) => String(n).padStart(2, '0');
const table = {};
let d = new Date(Date.UTC(2018, 8, 1, 12));
const end = new Date(Date.UTC(2059, 0, 1, 12));
while (d < end) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  if (p.day === '1') {
    const y = parseInt(p.year, 10);
    if (y >= 1440 && y <= 1480) table[`${y}-${parseInt(p.month, 10)}`] = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  d = new Date(d.getTime() + 86_400_000);
}
const out = `// Généré par tools/hijri/build.mjs depuis ICU (Umm al-Qura). Ne pas modifier à la main.\nimport type { HijriMonthTable } from './hijri';\n\nexport const UMM_AL_QURA_TABLE: HijriMonthTable = ${JSON.stringify(table, null, 0)};\n`;
writeFileSync(join(root, 'packages', 'core', 'src', 'calendar', 'hijriTable.ts'), out);
console.log(`${Object.keys(table).length} mois`);
