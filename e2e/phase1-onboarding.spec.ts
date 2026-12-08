import { expect, test } from '@playwright/test';
import { onboard, readKv, setNow, tid } from './helpers';

test.beforeEach(async ({ page }) => setNow(page, '2026-12-08T10:00:00+01:00'));

test('P1-E1 moins de 15 ans → écran de refus, aucune donnée conservée', async ({ page }) => {
  await page.goto('/');
  await tid(page, 'birth-year').fill('2015');
  await tid(page, 's01-continue').click();
  await expect(tid(page, 'screen-s05')).toBeVisible();
  expect(await readKv(page, 'app.profile')).toBeNull();
});

test('P1-E2 année invalide → message d’erreur', async ({ page }) => {
  await page.goto('/');
  await tid(page, 'birth-year').fill('20');
  await tid(page, 's01-continue').click();
  await expect(page.getByText('Indique une année de naissance valide')).toBeVisible();
});

test('P1-E3 questionnaire 5 / presque toujours → Avancé, objectifs et accueil', async ({ page }) => {
  await onboard(page, { answers: ['5', 'almost_always', 'often', 'often', 'often'] });
  await expect(tid(page, 'screen-s07')).toBeVisible();
  await expect(tid(page, 'home-level')).toContainText('Avancé');
  const p = await readKv<{ level: string }>(page, 'app.practice');
  expect(p?.level).toBe('advanced');
});

test('P1-E4 15 ans en Allemagne (seuil 16) → mode local uniquement', async ({ page }) => {
  await page.goto('/');
  await tid(page, 'birth-year').fill('2011');
  await tid(page, 'country-edit').click();
  await tid(page, 'country').fill('DE');
  await tid(page, 's01-continue').click();
  for (const q of ['q1-5', 'q2-rarely', 'q3-never', 'q4-never', 'q5-never']) await tid(page, q).click();
  await tid(page, 's02-continue').click();
  await expect(tid(page, 'minor-notice')).toBeVisible();
  await tid(page, 's03-finish').click();
  await tid(page, 's06-accept').click();
  await expect(tid(page, 'screen-s07')).toBeVisible();
  const prof = await readKv<{ accountMode: string }>(page, 'app.profile');
  expect(prof?.accountMode).toBe('LOCAL_ONLY_MINOR');
});

test('P1-E5 « Ce n’est pas moi » → choix manuel du niveau', async ({ page }) => {
  await page.goto('/');
  await tid(page, 'birth-year').fill('1995');
  await tid(page, 's01-continue').click();
  for (const q of ['q1-0', 'q2-rarely', 'q3-never', 'q4-never', 'q5-never']) await tid(page, q).click();
  await tid(page, 's02-continue').click();
  await tid(page, 's03-finish').click();
  await expect(tid(page, 'profile-level')).toContainText('Débutant');
  // jamais « commence par une seule prière » : l'objectif reste les 5
  await expect(tid(page, 'soft-start')).toHaveCount(0);
  await tid(page, 'not-me').click();
  await tid(page, 'level-intermediate').click();
  await expect(tid(page, 'profile-level')).toContainText('Intermédiaire');
});

test('P1-E6 brouillon repris après rechargement (onboarding_draft)', async ({ page }) => {
  await page.goto('/');
  await tid(page, 'birth-year').fill('1999');
  await tid(page, 's01-continue').click();
  await tid(page, 'q1-5').click();
  await page.reload();
  await expect(tid(page, 'screen-s02')).toBeVisible();
  expect((await readKv<{ answers: { q1?: string } }>(page, 'onboarding_draft'))?.answers.q1).toBe('5');
  await page.goto('/onboarding');
  await expect(tid(page, 'birth-year')).toHaveValue('1999');
});

test('P1-E7 Profil → العربية : dir="rtl" et libellés arabes ; thème sombre', async ({ page }) => {
  await onboard(page, { city: 'Lyon' });
  await tid(page, 'tab-profile').click();
  await tid(page, 'profile-lang-ar').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('الملف الشخصي').first()).toBeVisible();
  await tid(page, 'theme-dark').click();
  const s = await readKv<{ theme: string }>(page, 'app.settings');
  expect(s?.theme).toBe('dark');
  const ps = await readKv<{ cityName: string }>(page, 'app.prayerSettings');
  expect(ps?.cityName).toBe('Lyon');
});

test('P1-E8 Mes données → Tout effacer → retour à l’onboarding, plus aucune donnée', async ({ page }) => {
  await onboard(page);
  await page.goto('/settings/data');
  await tid(page, 'data-wipe').click();
  await tid(page, 'data-wipe-confirm').click();
  await expect(tid(page, 'screen-s01')).toBeVisible();
  expect(await readKv(page, 'app.profile')).toBeNull();
});
