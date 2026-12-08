import { expect, test, type Page } from '@playwright/test';
import { onboard, readKv, setNow, tid } from './helpers';

/** Toute requête hors du serveur de dev (aucune donnée perso ne doit sortir). */
function watchExternal(page: Page): string[] {
  const external: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!(u.host === 'localhost:8081' || u.protocol === 'data:' || u.protocol === 'blob:')) external.push(r.url());
  });
  return external;
}

test('P9-E1 ton « pote bienveillant » + espace jeune sur l’accueil', async ({ page }) => {
  await setNow(page, '2026-12-08T14:00:00+01:00');
  await page.goto('/');
  await expect(tid(page, 'screen-s01')).toBeVisible({ timeout: 60_000 });
  await tid(page, 'lang-fr').click();
  await expect(page.getByText('Bienvenue sur Irtiqa 🚀')).toBeVisible();
  await onboard(page);
  await expect(tid(page, 'home-badges')).toContainText('0 / 13');
  await expect(tid(page, 'home-gratitude')).toContainText('3 choses du jour');
  await expect(tid(page, 'home-faq')).toContainText('Sans jugement');
});

test('P9-E2 journal de shukr : 3 choses, local uniquement, streak', async ({ page }) => {
  await setNow(page, '2026-12-08T21:00:00+01:00');
  await onboard(page);
  const external = watchExternal(page);
  await tid(page, 'home-gratitude').click();
  await expect(tid(page, 'screen-gratitude')).toBeVisible();
  await tid(page, 'gratitude-1').fill('Le repas avec ma famille');
  await tid(page, 'gratitude-save').click();
  await expect(tid(page, 'gratitude-incomplete')).toBeVisible();
  await tid(page, 'gratitude-2').fill('Mon pote qui m’a appelé');
  await tid(page, 'gratitude-3').fill('Le soleil ce matin');
  await tid(page, 'gratitude-save').click();
  await expect(tid(page, 'gratitude-saved')).toContainText('Alhamdulillah');
  await expect(tid(page, 'gratitude-streak')).toContainText('1 jour(s)');
  await expect(tid(page, 'gratitude-history')).toContainText('Le soleil ce matin');
  const saved = await readKv<{ day: string; items: string[] }[]>(page, 'shukr.entries');
  expect(saved?.[0]?.day).toBe('2026-12-08');
  const outbox = await page.evaluate(() => localStorage.getItem('irtiqa:app.outbox') ?? '');
  expect(outbox).not.toMatch(/soleil|shukr|gratitude/i);
  expect(external).toEqual([]);
});

test('P9-E3 badges : 7 jours de shukr → célébration, collection, rien d’envoyé', async ({ page }) => {
  await setNow(page, '2026-12-08T21:00:00+01:00');
  await onboard(page);
  const days = ['2026-12-08', '2026-12-07', '2026-12-06', '2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02'];
  await page.evaluate((ds) => localStorage.setItem('irtiqa:shukr.entries', JSON.stringify(ds.map((day) => ({ day, items: ['a', 'b', 'c'], updated_at: `${day}T20:00:00Z` })))), days);
  await page.reload();
  const external = watchExternal(page);
  await expect(tid(page, 'badge-celebration')).toBeVisible({ timeout: 15_000 });
  await expect(tid(page, 'badge-celebration-name')).toHaveText('Gratitude');
  await expect(tid(page, 'confetti')).toBeAttached();
  await tid(page, 'badge-close').click();
  await expect(tid(page, 'badge-celebration')).toHaveCount(0);
  await expect(tid(page, 'home-badges')).toContainText('1 / 13');
  await tid(page, 'home-badges').click();
  await expect(tid(page, 'screen-badges')).toBeVisible();
  await expect(tid(page, 'badges-count')).toContainText('1 / 13');
  await expect(tid(page, 'badge-gratitude-state')).toContainText('Débloqué');
  await expect(tid(page, 'badge-fajr_bronze-state')).toHaveText('À débloquer');
  // aucun re-déclenchement au rechargement
  await page.reload();
  await expect(tid(page, 'screen-badges')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1200);
  await expect(tid(page, 'badge-celebration')).toHaveCount(0);
  const stored = await readKv<{ id: string }[]>(page, 'badges.unlocked');
  expect(stored?.map((u) => u.id)).toEqual(['gratitude']);
  expect(external).toEqual([]);
});

test('P9-E4 nouveaux défis : questions de check-in dédiées, médisance en streak sur l’accueil', async ({ page }) => {
  await setNow(page, '2026-12-08T21:00:00+01:00');
  await onboard(page);
  const external = watchExternal(page);
  for (const [type, question] of [
    ['screen_time', 'T’as respecté ta limite d’écran aujourd’hui ?'],
    ['sleep_fajr', 'Tu t’es couché avant minuit ?'],
    ['procrastination', 'T’as avancé sur ton objectif aujourd’hui ?'],
  ] as const) {
    await page.goto('/struggles/new');
    await tid(page, `type-${type}`).click();
    await tid(page, 'm4-save').click();
    const id = new URL(page.url()).pathname.split('/').pop()!;
    await page.goto(`/struggles/checkin?id=${id}`);
    await expect(page.getByText(question)).toBeVisible();
    await tid(page, 'limit-yes').click();
    await expect(tid(page, 'checkin-saved')).toBeVisible();
  }
  await page.goto('/struggles/new');
  for (const type of ['self_esteem', 'music', 'gossip']) await expect(tid(page, `type-${type}`)).toBeVisible();
  await tid(page, 'type-gossip').click();
  await tid(page, 'm4-start').fill('2026-12-01');
  await tid(page, 'm4-save').click();
  await expect(tid(page, 'm4-streak')).toHaveText('7 jour(s)');
  await page.goto('/');
  await expect(tid(page, 'home-challenge-gossip')).toBeVisible();
  expect(external).toEqual([]);
});

test('P9-E5 « Questions qu’on ose pas poser » : 7 questions, réponse + références, hors ligne', async ({ page }) => {
  await setNow(page, '2026-12-08T14:00:00+01:00');
  await onboard(page);
  await tid(page, 'home-faq').click();
  await expect(tid(page, 'screen-faq')).toBeVisible();
  for (const id of ['doubts', 'mocked', 'fajr', 'music', 'late', 'ramadan', 'ashamed']) await expect(tid(page, `faq-${id}`)).toBeVisible();
  await tid(page, 'faq-fajr').click();
  await expect(tid(page, 'faq-fajr-answer')).toContainText('réveil');
  await expect(tid(page, 'faq-fajr-answer')).toContainText('Muslim 657');
  await tid(page, 'faq-fajr').click();
  await expect(tid(page, 'faq-fajr-answer')).toHaveCount(0);
  await tid(page, 'faq-assistant').click();
  await expect(page).toHaveURL(/assistant/);
});
