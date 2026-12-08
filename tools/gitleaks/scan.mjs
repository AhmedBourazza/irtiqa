#!/usr/bin/env node
/**
 * Détection de secrets (plan §6 / DoD-5) — équivalent local de gitleaks, sans binaire externe.
 * En CI, l'action gitleaks officielle est AUSSI exécutée (voir .github/workflows/ci.yml).
 * Autorisés : secrets explicitement « test » des tests locaux (préfixes test-secret / internal-test-secret / pepper-de-test).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..', '..');
const SKIP = new Set(['node_modules', '.git', 'dist', 'dist-web', '.expo', '.turbo', 'test-results', '.packs', 'android', 'ios']);
const EXT = /\.(ts|tsx|js|mjs|cjs|json|ya?ml|md|sql|env|toml|sh|txt)$|^\.env/;
const RULES = [
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['Private key', /-----BEGIN (RSA |EC |OPENSSH |)PRIVATE KEY-----/],
  ['Supabase service JWT', /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.eyJ[^"'\s]{20,}\.[\w-]{20,}/],
  ['Clé API (sk-…)', /\b(sk-(ant-)?[A-Za-z0-9_-]{32,})/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}/],
  ['Generic secret assignment', /\b(secret|password|api[_-]?key|token)\s*[:=]\s*['"][A-Za-z0-9+/_-]{24,}['"]/i],
];
const ALLOW = [/test-secret-only-for-local-tests/, /internal-test-secret/, /pepper-de-test/];

const findings = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (EXT.test(name) && st.size < 2_000_000) {
      const lines = readFileSync(p, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (ALLOW.some((a) => a.test(line))) return;
        for (const [rule, re] of RULES) if (re.test(line)) findings.push(`${relative(root, p)}:${i + 1} ${rule}`);
      });
    }
  }
};
walk(root);
if (findings.length) {
  console.error(`✗ ${findings.length} secret(s) potentiel(s) :\n  ${findings.join('\n  ')}`);
  process.exit(1);
}
console.log('✔ aucun secret détecté (dépôt hors node_modules / dist)');
