#!/usr/bin/env node
/**
 * Construit le texte coranique embarqué (M6-F1) depuis Tanzil (texte uthmani, reproduction fidèle, attribution).
 * Sortie : packages/content/data/quran.json { suras, pages, verses, sha256 }
 * Usage : node tools/quran/build.mjs
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const cache = join(here, '.cache');
const TEXT_URL = 'https://tanzil.net/pub/download/index.php?marks=true&sajdah=true&rub=false&tatweel=true&quranType=uthmani&outType=txt-2&agree=true';
const META_URL = 'https://tanzil.net/res/text/metadata/quran-data.js';

async function get(url, file) {
  const p = join(cache, file);
  if (!existsSync(p)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
    writeFileSync(p, Buffer.from(await res.arrayBuffer()));
  }
  return readFileSync(p, 'utf8');
}

function evalArray(js, name) {
  const m = new RegExp(`QuranData\\.${name}\\s*=\\s*(\\[[\\s\\S]*?\\]);`).exec(js);
  if (!m) throw new Error(`${name} introuvable`);
  // Analyse sans exécuter le JS téléchargé : chaque sous-tableau [ … ] → éléments (nombres, chaînes '…' ou "…")
  const body = m[1].replace(/\/\/.*$/gm, '').slice(1, -1);
  const rows = [];
  for (const sub of body.matchAll(/\[([^\[\]]*)\]/g)) {
    const items = [...sub[1].matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|(-?\d+)/g)].map((t) =>
      t[3] !== undefined ? Number(t[3]) : (t[1] ?? t[2]).replace(/\\(.)/g, '$1'),
    );
    rows.push(items);
  }
  return rows;
}

async function main() {
  mkdirSync(cache, { recursive: true });
  const text = await get(TEXT_URL, 'quran-uthmani.txt');
  const meta = await get(META_URL, 'quran-data.js');
  const verses = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const [s, a, t] = line.split('|');
    if (t === undefined) continue;
    verses.push({ s: +s, a: +a, t });
  }
  if (verses.length !== 6236) throw new Error(`6236 versets attendus, ${verses.length} lus`);
  const suraRaw = evalArray(meta, 'Sura').filter((x) => Array.isArray(x) && x.length >= 7);
  const suras = suraRaw.slice(0, 114).map(([start, ayas, order, rukus, name, tname, ename, type], i) => ({
    index: i + 1, start, ayas, name, tname, ename, type,
  }));
  const pages = evalArray(meta, 'Page').filter((x) => Array.isArray(x) && x.length === 2).slice(0, 604);
  if (pages.length !== 604) throw new Error(`604 pages attendues, ${pages.length}`);
  const verseTexts = verses.map((v) => v.t);
  const sha256 = createHash('sha256').update(verseTexts.join('\n'), 'utf8').digest('hex');
  const out = { source: 'Tanzil Quran Text (Uthmani), tanzil.net — CC BY 3.0, verbatim', suras, pages, verses: verseTexts, sha256 };
  const outPath = join(root, 'packages', 'content', 'data', 'quran.json');
  writeFileSync(outPath, JSON.stringify(out));
  console.log(`${verses.length} versets, ${suras.length} sourates, ${pages.length} pages, sha256 ${sha256}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
