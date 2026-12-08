#!/usr/bin/env node
/**
 * Construit la base de villes embarquée (M1-F4, S04) depuis GeoNames `cities15000` (CC BY 4.0).
 * Sortie : packages/content/data/cities15000.json
 * Tuple : [geonameId, nom, nomAscii, nomArabe|"", codePays, lat, lon, fuseau, population]
 * Usage : node tools/geonames/build.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const cacheDir = join(here, '.cache');
const zipPath = join(cacheDir, 'cities15000.zip');
const outPath = join(root, 'packages', 'content', 'data', 'cities15000.json');
const URL = 'https://download.geonames.org/export/dump/cities15000.zip';

/** Lit le premier fichier d'une archive zip (en-tête local), méthode « deflate » ou « store ». */
function readFirstZipEntry(buf) {
  if (buf.readUInt32LE(0) !== 0x04034b50) throw new Error('Archive zip invalide');
  const method = buf.readUInt16LE(8);
  let compSize = buf.readUInt32LE(18);
  const nameLen = buf.readUInt16LE(26);
  const extraLen = buf.readUInt16LE(28);
  const start = 30 + nameLen + extraLen;
  if (compSize === 0) {
    // taille dans le répertoire central
    const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    const cdOffset = buf.readUInt32LE(eocd + 16);
    compSize = buf.readUInt32LE(cdOffset + 20);
  }
  const data = buf.subarray(start, start + compSize);
  if (method === 0) return data;
  if (method === 8) return inflateRawSync(data);
  throw new Error(`Méthode zip non supportée : ${method}`);
}

async function main() {
  mkdirSync(cacheDir, { recursive: true });
  if (!existsSync(zipPath)) {
    console.log(`Téléchargement ${URL}`);
    const res = await fetch(URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));
  }
  const text = readFirstZipEntry(readFileSync(zipPath)).toString('utf8');
  const arabic = /[؀-ۿ]/;
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const c = line.split('\t');
    const alt = (c[3] || '').split(',').find((n) => arabic.test(n)) || '';
    out.push([
      Number(c[0]),
      c[1],
      c[2],
      alt,
      c[8],
      Math.round(Number(c[4]) * 1000) / 1000,
      Math.round(Number(c[5]) * 1000) / 1000,
      c[17],
      Number(c[14]) || 0,
    ]);
  }
  out.sort((a, b) => b[8] - a[8]);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(out));
  console.log(`${out.length} villes → ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
