import { expect, test } from '@playwright/test';
import { onboard, readKv, setNow, tid } from './helpers';

test.beforeEach(async ({ page }) => setNow(page, '2026-12-08T09:00:00+01:00'));

test('P3-E1 33 appuis → objectif atteint ; annuler ; archive du jour', async ({ page }) => {
  await onboard(page, { answers: ['0', 'rarely', 'never', 'never', 'never'] });
  await tid(page, 'home-tasbih').click();
  await expect(tid(page, 'screen-s11')).toBeVisible();
  const target = Number((await tid(page, 'tasbih-count').innerText()).split('/')[1]);
  for (let i = 0; i < target; i++) await tid(page, 'tasbih-tap').click();
  await expect(tid(page, 'tasbih-goal')).toBeVisible();
  await tid(page, 'tasbih-undo').click();
  await expect(tid(page, 'tasbih-count')).toHaveText(`${target - 1} / ${target}`);
  const rows = await readKv<{ day: string; count: number }[]>(page, 'app.dhikrDays');
  expect(rows?.find((r) => r.day === '2026-12-08')?.count).toBe(target - 1);
});

test('P3-E2 objectif hors bornes refusé ; formule changée', async ({ page }) => {
  await onboard(page);
  await tid(page, 'home-tasbih').click();
  await tid(page, 'tasbih-target').fill('0');
  await tid(page, 'tasbih-target-save').click();
  await expect(page.getByText('entre 1 et 1 000')).toBeVisible();
  await tid(page, 'tasbih-target').fill('100');
  await tid(page, 'tasbih-target-save').click();
  await expect(tid(page, 'tasbih-count')).toHaveText('0 / 100');
  await tid(page, 'formula-subhanallah').click();
  await expect(page.getByText('SubhanAllah —')).toBeVisible();
});
