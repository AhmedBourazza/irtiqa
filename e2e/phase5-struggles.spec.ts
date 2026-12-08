import { expect, test } from '@playwright/test';
import { onboard, setNow, tid } from './helpers';

const RELAPSE = "C'est ok, va prendre une douche, fais tes ablutions, fais istighfar, et on recommence. Ton record est de 12 jours, tu peux le battre.";

test('P5-E1 Mes défis : création, rechute (message imposé), annulation, ZÉRO requête réseau', async ({ page }) => {
  await setNow(page, '2026-12-08T21:00:00+01:00');
  await onboard(page, { struggle: 'yes' });
  // l'onboarding ouvre directement l'ajout d'un défi
  await expect(tid(page, 'screen-s15')).toBeVisible();
  const external: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!(u.host === 'localhost:8081' || u.protocol === 'data:' || u.protocol === 'blob:')) external.push(r.url());
  });
  await tid(page, 'm4-start').fill('2026-11-26');
  await tid(page, 'm4-save').click();
  // masturbation / porno : on choisit d'abord le plan (ici arrêt direct)
  await expect(tid(page, 'program-setup')).toBeVisible();
  await tid(page, 'plan-stop').click();
  await tid(page, 'program-start').click();
  await expect(tid(page, 'm4-streak')).toHaveText('12 jour(s)');
  await tid(page, 'm4-relapse').click();
  await expect(tid(page, 'relapse-message')).toContainText(RELAPSE);
  await expect(tid(page, 'm4-record')).toContainText('12');
  await tid(page, 'relapse-undo').click();
  await expect(tid(page, 'm4-streak')).toHaveText('12 jour(s)');
  // aucune donnée M4 dans l'outbox ni dans l'état synchronisable
  const outbox = await page.evaluate(() => localStorage.getItem('irtiqa:app.outbox') ?? '');
  expect(outbox).not.toMatch(/struggle|relapse|checkin/i);
  expect(external).toEqual([]);
});

test('P5-E2 PIN : verrouillage, mauvais code, déverrouillage', async ({ page }) => {
  await setNow(page, '2026-12-08T21:00:00+01:00');
  await onboard(page);
  await page.goto('/struggles');
  await tid(page, 'm4-setpin').fill('4321');
  await tid(page, 'm4-setpin-save').click();
  await page.reload(); // relance de l'app = verrouillé
  await expect(tid(page, 'screen-m4-lock')).toBeVisible();
  await tid(page, 'm4-pin').fill('1111');
  await tid(page, 'm4-unlock').click();
  await expect(page.getByText('Code incorrect.')).toBeVisible();
  await tid(page, 'm4-pin').fill('4321');
  await tid(page, 'm4-unlock').click();
  await expect(tid(page, 'screen-s13')).toBeVisible();
});

test('P5-E3 anxiété : 3 soirs « très mal » → écran d’aide', async ({ page }) => {
  await setNow(page, '2026-12-06T21:00:00+01:00');
  await onboard(page);
  await page.goto('/struggles/new');
  await tid(page, 'type-anxiety').click();
  await tid(page, 'm4-save').click();
  const id = new URL(page.url()).pathname.split('/').pop()!;
  for (const day of ['2026-12-06', '2026-12-07', '2026-12-08']) {
    await page.evaluate((d) => localStorage.setItem('irtiqa:debug.now', JSON.stringify({ at: `${d}T21:00:00+01:00`, setAt: Date.now() })), day);
    await page.goto(`/struggles/checkin?id=${id}`);
    await tid(page, 'mood-very_bad').click();
  }
  await expect(tid(page, 'screen-s20')).toBeVisible();
  await expect(tid(page, 'call-helpline')).toContainText('3114');
});

test('P5-E4 programme Rester clean : paliers 2 → 1 → 0, tâches, SOS, accueil direct, ZÉRO requête réseau', async ({ page }) => {
  await setNow(page, '2026-12-08T21:00:00+01:00');
  await onboard(page, { struggle: 'yes' });
  await expect(tid(page, 'screen-s15')).toBeVisible();
  const external: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!(u.host === 'localhost:8081' || u.protocol === 'data:' || u.protocol === 'blob:')) external.push(r.url());
  });
  await tid(page, 'm4-save').click();
  await tid(page, 'plan-stepdown').click();
  await tid(page, 'program-start').click(); // sans fréquence choisie : rien ne se lance
  await expect(tid(page, 'program-setup')).toBeVisible();
  await tid(page, 'baseline-3').click();
  await expect(tid(page, 'program-path')).toContainText('2 → 1 → 0');
  await tid(page, 'program-start').click();
  await expect(tid(page, 'program-cap')).toHaveText('Cette semaine : 2 max');
  await tid(page, 'm4-relapse').click();
  await expect(tid(page, 'program-used')).toHaveText('1/2 cette semaine');
  // tâche n°1 : se désabonner des comptes 18+
  await tid(page, 'task-unfollow').click();
  await expect(tid(page, 'task-unfollow')).toHaveAttribute('aria-checked', 'true');
  // guide de blocage : DNS filtrant Android
  await tid(page, 'program-block').click();
  await tid(page, 'block-tab-android').click();
  await expect(tid(page, 'block-dns')).toHaveText('family.cloudflare-dns.com');
  await tid(page, 'block-done').click();
  await expect(tid(page, 'task-block')).toHaveAttribute('aria-checked', 'true');
  // SOS : l'envie surmontée est comptée
  await tid(page, 'program-sos').click();
  await tid(page, 'sos-start').click();
  await tid(page, 'sos-s1').click();
  await tid(page, 'sos-held').click();
  await expect(tid(page, 'sos-won')).toBeVisible();
  await page.goBack();
  await expect(tid(page, 'program-wins')).toContainText('1');
  await tid(page, 'label-direct').click();
  expect(external).toEqual([]);
  // accueil : mission directe et simple
  await page.goto('/');
  await expect(tid(page, 'home-missions')).toBeVisible();
  await expect(tid(page, 'home-challenge-masturbation_porn')).toContainText('Pas de masturbation aujourd’hui');
  await expect(tid(page, 'home-challenge-masturbation_porn')).toContainText('Reste 1 max cette semaine');
  await expect(tid(page, 'home-ring-prayers')).toContainText('Faire mes 5 prières');
});
