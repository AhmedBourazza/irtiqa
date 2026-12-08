/**
 * Captures de revue de la refonte UI v2 (docs/screens/v2) — aucune assertion métier, contrôle visuel manuel.
 * Couvre tous les écrans en clair / sombre, l'arabe (RTL), un petit téléphone (360) et une tablette (768).
 * Les captures v1 (avant refonte) restent dans docs/screens.
 */
import { expect, test, type Page } from '@playwright/test';
import { onboard, setNow, tid } from './helpers';

const dir = 'docs/screens/v2';

async function cap(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(900); // fondu des photos et animations d'entrée
  await page.screenshot({ path: `${dir}/${name}.png` });
}

/** Fait défiler le contenu principal (ScrollView RNW) d'un écran. */
async function scrollDown(page: Page, px: number): Promise<void> {
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, px);
}

const SCREENS: [string, string][] = [
  ['quran', '/quran'],
  ['reader', '/reader/1'],
  ['tasbih', '/tasbih'],
  ['goals', '/goals'],
  ['profile', '/profile'],
  ['stats', '/stats'],
  ['struggles', '/struggles'],
  ['assistant', '/assistant'],
  ['calendar', '/calendar'],
  ['qibla', '/qibla'],
  ['help', '/help'],
  ['account', '/account'],
  ['about', '/about'],
  ['settings-prayer', '/settings/prayer'],
  ['settings-notifications', '/settings/notifications'],
  ['settings-ai', '/settings/ai'],
  ['settings-data', '/settings/data'],
];

for (const scheme of ['dark', 'light'] as const) {
  test.describe(`v2 ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: { width: 390, height: 844 } });

    test(`onboarding ${scheme}`, async ({ page }) => {
      await setNow(page, '2026-12-08T13:15:00+01:00');
      await page.goto('/');
      await expect(tid(page, 'screen-s01')).toBeVisible({ timeout: 60_000 });
      await tid(page, 'lang-fr').click();
      await tid(page, 'birth-year').fill('2000');
      await cap(page, `${scheme}-s01-welcome`);
      await tid(page, 's01-continue').click();
      await tid(page, 'q1-3-4').click();
      await tid(page, 'q2-sometimes').click();
      await cap(page, `${scheme}-s02-questionnaire`);
      for (const k of ['q3', 'q4', 'q5']) await tid(page, `${k}-sometimes`).click();
      await tid(page, 's02-continue').click();
      await cap(page, `${scheme}-s03-choices`);
      await tid(page, 's03-finish').click();
      await cap(page, `${scheme}-s06-profile-card`);
    });

    test(`écrans ${scheme}`, async ({ page }) => {
      await setNow(page, '2026-12-08T13:15:00+01:00');
      await onboard(page, { answers: ['3-4', 'sometimes', 'sometimes', 'often', 'sometimes'] });
      await expect(tid(page, 'screen-s07')).toBeVisible();
      await cap(page, `${scheme}-home-1`);
      await scrollDown(page, 700);
      await cap(page, `${scheme}-home-2`);
      await scrollDown(page, 900);
      await cap(page, `${scheme}-home-3`);
      await tid(page, 'tab-prayers').click();
      await tid(page, 'mark-dhuhr').click();
      await cap(page, `${scheme}-prayers`);
      for (const [name, url] of SCREENS) {
        await page.goto(url);
        await page.waitForTimeout(600);
        await cap(page, `${scheme}-${name}`);
      }
    });
  });
}

test.describe('v2 arabe RTL', () => {
  test.use({ colorScheme: 'dark', viewport: { width: 390, height: 844 } });
  test('écrans AR', async ({ page }) => {
    await setNow(page, '2026-12-08T13:15:00+01:00');
    await onboard(page);
    await tid(page, 'tab-profile').click();
    await tid(page, 'profile-lang-ar').click();
    await cap(page, 'ar-profile');
    await tid(page, 'tab-index').click();
    await cap(page, 'ar-home-1');
    await scrollDown(page, 700);
    await cap(page, 'ar-home-2');
    await tid(page, 'tab-prayers').click();
    await cap(page, 'ar-prayers');
    await tid(page, 'tab-quran').click();
    await cap(page, 'ar-quran');
    await tid(page, 'tab-goals').click();
    await cap(page, 'ar-goals');
    for (const [name, url] of [['tasbih', '/tasbih'], ['reader', '/reader/1'], ['calendar', '/calendar']]) {
      await page.goto(url!);
      await cap(page, `ar-${name}`);
    }
  });
});

for (const [label, vp] of [['small-360', { width: 360, height: 740 }], ['tablet-768', { width: 768, height: 1024 }]] as const) {
  test.describe(`v2 ${label}`, () => {
    test.use({ colorScheme: 'light', viewport: vp });
    test(`écrans ${label}`, async ({ page }) => {
      await setNow(page, '2026-12-08T13:15:00+01:00');
      await onboard(page);
      await cap(page, `${label}-home`);
      await tid(page, 'tab-prayers').click();
      await cap(page, `${label}-prayers`);
      for (const [name, url] of [['quran', '/quran'], ['tasbih', '/tasbih'], ['goals', '/goals'], ['profile', '/profile'], ['struggles', '/struggles']]) {
        await page.goto(url!);
        await cap(page, `${label}-${name}`);
      }
    });
  });
}
