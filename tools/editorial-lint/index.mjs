#!/usr/bin/env node
/**
 * Lint éditorial (charte SFG §2 / DoD-6) : aucun texte culpabilisant, menaçant ou de « dette » de prières
 * dans les textes livrés (i18n + modèles embarqués). Les textes religieux restent hors IA (contrôle côté packages/ai).
 * Sortie non nulle si un terme interdit apparaît.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FORBIDDEN = {
  fr: [/\bhonte\b/i, /\bhonteu/i, /tu aurais d[ûu]/i, /\bdette\b/i, /prières? dues?/i, /\bpéché/i, /\bpunition/i, /\benfer\b/i, /\bnul(le)?\b/i, /\bpitoyable/i, /\bdéçu/i, /\bparess/i, /\bmauvais musulman/i, /rattrap/i, /\bqada\b/i],
  en: [/\bshame/i, /you should have/i, /\bdebt\b/i, /prayers? owed/i, /\bsinful\b/i, /\bhell\b/i, /\bpathetic/i, /\blazy\b/i, /\bdisappoint/i, /bad muslim/i, /\bmake[ -]?up\b/i, /\bqada\b/i],
  // mots entiers (عار est aussi contenu dans إشعارات « notifications »)
  ar: [/(^|[\s،.])(ال)?عار([\s،.!؟]|$)/, /جهنم/, /(^|\s)كسول/, /خيبة/, /تعويض/, /(^|\s)قضاء/],
};

const flatten = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flatten(v, p ? `${p}.${k}` : k) : [[p ? `${p}.${k}` : k, String(v)]]));
const hits = [];
for (const loc of ['fr', 'en', 'ar']) {
  const json = JSON.parse(readFileSync(join(root, `packages/i18n/src/locales/${loc}.json`), 'utf8'));
  for (const [k, v] of flatten(json)) for (const re of FORBIDDEN[loc]) if (re.test(v)) hits.push(`i18n/${loc}:${k} → ${re}`);
}
// Titre de FAQ voulu tel quel : c'est la question de l'utilisateur, citée pour le rassurer (jamais un reproche).
const ALLOWED = new Set(['J’ai honte de demander', 'I’m too embarrassed to ask', 'أستحي أن أسأل']);
// modèles embarqués (templates.ts, help.ts, faq.ts) : chaînes fr / en / ar
for (const f of ['packages/content/src/templates.ts', 'packages/content/src/help.ts', 'packages/content/src/faq.ts']) {
  const src = readFileSync(join(root, f), 'utf8');
  for (const m of src.matchAll(/\b(fr|en|ar):\s*(['"`])((?:\.|(?!\2).)*)\2/g)) {
    if (ALLOWED.has(m[3])) continue;
    for (const re of FORBIDDEN[m[1]]) if (re.test(m[3])) hits.push(`${f} (${m[1]}) « ${m[3].slice(0, 50)} » → ${re}`);
  }
}
if (hits.length) {
  console.error(`✗ lint éditorial : ${hits.length} occurrence(s)\n  ${hits.join('\n  ')}`);
  process.exit(1);
}
console.log('✔ lint éditorial : aucun terme interdit (i18n ar/fr/en + modèles embarqués)');
