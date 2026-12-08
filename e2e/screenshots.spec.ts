/** Captures d'écran de revue (docs/screens) — pas d'assertion métier, sert au contrôle visuel manuel. */
import { test } from '@playwright/test';
import { onboard, setNow, tid } from './helpers';

const shot = (name: string) => `docs/screens/${name}.png`;

test('captures FR', async ({ page }) => {
  await setNow(page, '2026-12-08T13:15:00+01:00');
  await onboard(page, { answers: ['3-4', 'sometimes', 'sometimes', 'often', 'sometimes'] });
  await page.screenshot({ path: shot('s07-home-fr'), fullPage: true });
  await tid(page, 'tab-prayers').click();
  await tid(page, 'mark-dhuhr').click();
  await page.screenshot({ path: shot('s08-prayers-fr'), fullPage: true });
  await page.goto('/tasbih');
  for (let i = 0; i < 5; i++) await tid(page, 'tasbih-tap').click();
  await page.screenshot({ path: shot('s11-tasbih-fr'), fullPage: true });
  await page.goto('/reader/1');
  await page.screenshot({ path: shot('reader-p1') });
  await page.goto('/calendar');
  await page.screenshot({ path: shot('s10-calendar-fr'), fullPage: true });
});

test('captures AR (RTL)', async ({ page }) => {
  await setNow(page, '2026-12-08T13:15:00+01:00');
  await onboard(page);
  await tid(page, 'tab-profile').click();
  await tid(page, 'profile-lang-ar').click();
  await tid(page, 'tab-index').click();
  await page.screenshot({ path: shot('s07-home-ar'), fullPage: true });
  await tid(page, 'tab-prayers').click();
  await page.screenshot({ path: shot('s08-prayers-ar'), fullPage: true });
});
