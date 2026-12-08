#!/usr/bin/env node
/**
 * Licences des dépendances de PRODUCTION (app + API + paquets) : refuse GPL / AGPL / LGPL / SSPL / licence inconnue
 * (plan §6 — distribution sur les stores). Utilise `pnpm licenses list --prod --json`.
 */
import { execSync } from 'node:child_process';

const DENY = /\b(A?GPL|LGPL|SSPL|EUPL|CC-BY-NC|Commons Clause)/i;
const ALLOW_PKG = new Set([]); // dérogations documentées si besoin
const raw = execSync('pnpm licenses list --prod --json -r', { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const byLicense = JSON.parse(raw);
const bad = [];
let count = 0;
for (const [license, pkgs] of Object.entries(byLicense)) {
  for (const p of pkgs) {
    count++;
    const dual = /\bOR\b/.test(license) && license.split(/\s+OR\s+/).some((l) => !DENY.test(l) && l !== 'Unknown');
    if ((DENY.test(license) && !dual) || license === 'Unknown') if (!ALLOW_PKG.has(p.name)) bad.push(`${p.name}@${p.versions?.join(',') ?? '?'} : ${license}`);
  }
}
if (bad.length) {
  console.error(`✗ ${bad.length} dépendance(s) à licence refusée ou inconnue :\n  ${bad.join('\n  ')}`);
  process.exit(1);
}
console.log(`✔ licences OK (${count} paquets de production, licences : ${Object.keys(byLicense).sort().join(', ')})`);
