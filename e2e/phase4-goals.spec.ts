import { expect, test } from '@playwright/test';
import { onboard, setNow, tid } from './helpers';

test('P4-E1 démarrage en douceur réussi 14 jours → proposition « ajouter Isha », Oui appliqué', async ({ page }) => {
  await setNow(page, '2026-12-08T10:00:00+01:00');
  await onboard(page, { answers: ['0', 'rarely', 'never', 'never', 'never'] });
  await expect(tid(page, 'screen-s07')).toBeVisible();
  // historique : profil créé il y a 20 jours, Maghrib « dans le temps » les 14 derniers jours
  await page.evaluate(() => {
    const key = (k: string) => `irtiqa:app.${k}`;
    const prof = JSON.parse(localStorage.getItem(key('profile'))!);
    prof.createdAt = '2026-11-18T10:00:00.000Z';
    localStorage.setItem(key('profile'), JSON.stringify(prof));
    const days: Record<string, unknown> = {};
    for (let i = 1; i <= 14; i++) {
      const d = new Date(Date.UTC(2026, 11, 8 - i)).toISOString().slice(0, 10);
      days[d] = { day: d, statuses: [null, null, null, 2, null], validated_at: [null, null, null, null, null], jumuah: false, shaf_witr: null, updated_at: `${d}T18:00:00.000Z` };
    }
    localStorage.setItem(key('prayerDays'), JSON.stringify(days));
    localStorage.setItem(key('lastOpenedAt'), JSON.stringify('2026-12-07T20:00:00.000Z'));
  });
  await page.reload();
  await expect(tid(page, 'proposal-card')).toBeVisible();
  await expect(tid(page, 'proposal-card')).toContainText('Isha');
  await tid(page, 'proposal-yes').click();
  await expect(tid(page, 'proposal-done')).toContainText('C’est noté'.replace('’', "'"));
  const practice = await page.evaluate(() => JSON.parse(localStorage.getItem('irtiqa:app.practice')!));
  expect(practice.softStartPrayers).toEqual([3, 4]);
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
