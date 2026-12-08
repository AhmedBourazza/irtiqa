import { expect, test } from '@playwright/test';
import { onboard, setNow, tid } from './helpers';

test('P6-E1 Al-Fatiha hors ligne, page lue comptée, traduction indisponible → message, arabe conservé', async ({ page }) => {
  await setNow(page, '2026-12-08T10:00:00+01:00');
  await onboard(page);
  await tid(page, 'tab-quran').click();
  await expect(tid(page, 'quran-today')).toContainText('0 /');
  await tid(page, 'sura-1').click();
  await expect(tid(page, 'reader-page')).toHaveText('Page 1');
  await expect(tid(page, 'verse-1-1')).toContainText('بِسْمِ');
  await expect(tid(page, 'verse-1-7')).toBeVisible();
  await tid(page, 'mark-read').click();
  await tid(page, 'toggle-translation').click();
  await expect(tid(page, 'translation-error')).toBeVisible();
  await expect(tid(page, 'verse-1-1')).toBeVisible();
  await tid(page, 'next-page').click();
  await expect(tid(page, 'reader-page')).toHaveText('Page 2');
  await expect(tid(page, 'verse-2-1')).toBeVisible();
  await page.goto('/quran');
  await expect(tid(page, 'quran-today')).toContainText('1 /');
});
