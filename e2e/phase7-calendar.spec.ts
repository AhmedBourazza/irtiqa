import { expect, test } from '@playwright/test';
import { onboard, setNow, tid } from './helpers';
import { toHijri } from '../packages/core/src/calendar/hijri';

test('P7-E1 date hégirienne du jour = moteur core ; ajustement ±1 ; jeûne noté', async ({ page }) => {
  await setNow(page, '2026-12-10T10:00:00+01:00'); // jeudi
  await onboard(page, { answers: ['5', 'almost_always', 'often', 'often', 'often'] });
  await page.goto('/calendar');
  const h = toHijri('2026-12-10', 0);
  await expect(tid(page, 'hijri-today')).toContainText(`${h.day} `);
  await expect(tid(page, 'hijri-today')).toContainText(String(h.year));
  await tid(page, 'offset-1').click();
  const h1 = toHijri('2026-12-10', 1);
  await expect(tid(page, 'hijri-today')).toContainText(`${h1.day} `);
  await expect(tid(page, 'fast-monday_thursday')).toBeVisible();
  await tid(page, 'fasted-monday_thursday').click();
  await expect(tid(page, 'fasted-monday_thursday')).toHaveText('Jeûne noté');
});

test('P7-E2 Débutant : pas de jeûnes surérogatoires proposés', async ({ page }) => {
  await setNow(page, '2026-12-10T10:00:00+01:00');
  await onboard(page, { answers: ['0', 'rarely', 'never', 'never', 'never'] });
  await page.goto('/calendar');
  await expect(tid(page, 'fast-monday_thursday')).toHaveCount(0);
});
