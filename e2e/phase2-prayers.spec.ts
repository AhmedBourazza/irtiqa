import { expect, test } from '@playwright/test';
import { onboard, readKv, setNow, tid } from './helpers';

// 8 déc. 2026, Paris : Dhuhr ≈ 12:4x, Asr ≈ 14:3x → à 13:15, Dhuhr est ouvert
test.beforeEach(async ({ page }) => setNow(page, '2026-12-08T13:15:00+01:00'));

test('P2-E1 horaires de Paris affichés, Dhuhr validé dans son créneau', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await onboard(page);
  await tid(page, 'tab-prayers').click();
  await expect(tid(page, 'screen-s08')).toBeVisible();
  await expect(tid(page, 'next-line')).toContainText('Asr');
  await tid(page, 'mark-dhuhr').click();
  await expect(tid(page, 'status-dhuhr')).toHaveText(/Au début du temps|Dans le temps/);
  const days = await readKv<Record<string, { statuses: (number | null)[] }>>(page, 'app.prayerDays');
  expect([2, 3]).toContain(days?.['2026-12-08']?.statuses[1]);
  const outbox = await readKv<{ table: string }[]>(page, 'app.outbox');
  expect(outbox?.some((e) => e.table === 'prayer_days')).toBe(true);
  expect(errors.filter((e) => /nested|Maximum update depth|Warning:/.test(e))).toEqual([]);
});

test('P2-E2 prière future non validable ; correction par appui long', async ({ page }) => {
  await onboard(page);
  await tid(page, 'tab-prayers').click();
  await expect(tid(page, 'mark-asr')).toHaveCount(0);
  await tid(page, 'prayer-fajr').click({ delay: 900 });
  await tid(page, 'set-fajr-1').click();
  await expect(tid(page, 'status-fajr')).toHaveText('En retard');
});

test('P2-E3 mode Pause et Qibla', async ({ page }) => {
  await onboard(page);
  await tid(page, 'tab-prayers').click();
  await tid(page, 'prayers-more').click(); // options repliées (v3)
  await tid(page, 'mode-pause').click();
  await expect(page.getByText('Aucun rappel et aucun jour compté')).toBeVisible();
  await tid(page, 'open-qibla').click();
  await expect(tid(page, 'qibla-bearing')).toContainText('119');
});

test('P2-E4 sans ville → invitation à choisir une ville', async ({ page }) => {
  await onboard(page, { city: '' });
  await tid(page, 'tab-prayers').click();
  await expect(tid(page, 'prayers-choose-city')).toBeVisible();
});
