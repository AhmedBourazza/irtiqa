import { expect, test } from '@playwright/test';
import { onboard, setNow, tid } from './helpers';

test('P4-E1 débutant qui ne prie pas : objectif les 5 (jamais « une seule prière »), coach « c’est la base »', async ({ page }) => {
  await setNow(page, '2026-12-08T10:00:00+01:00');
  await onboard(page, { answers: ['0', 'rarely', 'never', 'never', 'never'] });
  await expect(tid(page, 'screen-s07')).toBeVisible();
  const practice = await page.evaluate(() => JSON.parse(localStorage.getItem('irtiqa:app.practice')!));
  expect(practice.level).toBe('beginner');
  expect(practice.softStartPrayers).toEqual([]);
  // 10 h : aucune prière en cours → rappel de la base
  await expect(tid(page, 'home-coach-title')).toHaveText('Les 5 prières, c’est la base.');
  await expect(tid(page, 'home-coach')).toContainText('force-toi un peu');
  await expect(tid(page, 'home-coach')).not.toContainText(/une seule/i);
  await expect(tid(page, 'home-ring-prayers')).toContainText('Faire mes 5 prières');
});

test('P4-E2 hiérarchie des objectifs et série visibles', async ({ page }) => {
  await setNow(page, '2026-12-08T10:00:00+01:00');
  await onboard(page);
  await tid(page, 'tab-goals').click();
  await expect(tid(page, 'goal-status-prayer')).toHaveText('En cours');
  await expect(tid(page, 'goal-status-quran')).toHaveText('Verrouillé');
  await expect(tid(page, 'prayer-streak')).toBeVisible();
  await tid(page, 'goals-stats').click();
  await expect(tid(page, 'screen-s19')).toBeVisible();
});
