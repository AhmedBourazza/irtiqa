#!/usr/bin/env node
/**
 * Génère les icônes de l'app (PNG) depuis apps/mobile/assets/brand/logo.svg avec Chromium (Playwright).
 * Usage : node tools/brand/render-icons.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const assets = join(root, 'apps/mobile/assets');
const svg = readFileSync(join(assets, 'brand/logo.svg'), 'utf8');
// Variante sans fond (premier plan Android, splash) et monochrome.
const noBg = svg.replace(/<rect width="1024" height="1024" rx="232" fill="url\(#bg\)"\/>/, '');
const mono = noBg.replace(/#FFD166/g, '#FFFFFF');
const fgOnly = noBg.replace(/fill="#FFFFFF"/, 'fill="#0E6E4E"');

const jobs = [
  { file: 'icon.png', size: 1024, html: svg.replace('rx="232"', 'rx="0"'), bg: 'transparent' }, // iOS arrondit lui-même
  { file: 'favicon.png', size: 48, html: svg, bg: 'transparent' },
  // adaptive icon : premier plan dans la zone sûre (66 %), fond uni dégradé
  { file: 'android-icon-foreground.png', size: 512, html: noBg, bg: 'transparent', scale: 0.62 },
  { file: 'android-icon-background.png', size: 512, html: svg.replace(/<g fill="#FFFFFF">[\s\S]*<\/svg>/, '</svg>').replace('rx="232"', 'rx="0"'), bg: 'transparent' },
  { file: 'android-icon-monochrome.png', size: 432, html: mono, bg: 'transparent', scale: 0.62 },
  { file: 'splash-icon.png', size: 1024, html: fgOnly, bg: 'transparent', scale: 0.7 },
];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage();
for (const j of jobs) {
  const s = j.scale ?? 1;
  await page.setViewportSize({ width: j.size, height: j.size });
  await page.setContent(`<html><body style="margin:0;background:${j.bg};display:flex;align-items:center;justify-content:center;width:${j.size}px;height:${j.size}px">
    <div style="width:${j.size * s}px;height:${j.size * s}px">${j.html.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`);
  await page.screenshot({ path: join(assets, j.file), omitBackground: true });
  console.log('✔', j.file, `${j.size}px`);
}
await browser.close();
