import { expect, type Page } from '@playwright/test';

/** Horloge simulée (dev uniquement) : `irtiqa:debug.now`. */
export async function setNow(page: Page, iso: string): Promise<void> {
  await page.addInitScript((at) => {
    if (!sessionStorage.getItem('irtiqa-now-set')) {
      localStorage.setItem('irtiqa:debug.now', JSON.stringify({ at, setAt: Date.now() }));
      sessionStorage.setItem('irtiqa-now-set', '1');
    }
  }, iso);
}

export const tid = (page: Page, id: string) => page.getByTestId(id);

export interface OnboardOpts {
  birthYear?: string;
  country?: string;
  answers?: [string, string, string, string, string];
  city?: string;
  struggle?: 'yes' | 'no';
  aiConsent?: boolean;
}

/** Onboarding complet S01 → S06 par l'interface. */
export async function onboard(page: Page, o: OnboardOpts = {}): Promise<void> {
  await page.goto('/');
  await expect(tid(page, 'screen-s01')).toBeVisible({ timeout: 60_000 });
  await tid(page, 'lang-fr').click();
  await tid(page, 'birth-year').fill(o.birthYear ?? '2000');
  if (o.country) {
    await tid(page, 'country-edit').click();
    await tid(page, 'country').fill(o.country);
  }
  await tid(page, 's01-continue').click();
  await expect(tid(page, 'screen-s02')).toBeVisible();
  const a = o.answers ?? ['3-4', 'sometimes', 'sometimes', 'sometimes', 'sometimes'];
  for (let i = 0; i < 5; i++) await tid(page, `q${i + 1}-${a[i]}`).click();
  await tid(page, 's02-continue').click();
  await expect(tid(page, 'screen-s03')).toBeVisible();
  if (o.struggle) await tid(page, `struggle-${o.struggle}`).click();
  if (o.city !== '') {
    await tid(page, 'choose-city').click();
    await tid(page, 'city-search').fill(o.city ?? 'Paris');
    await page.locator('[data-testid^="city-"]').filter({ hasText: o.city ?? 'Paris' }).first().click();
    await expect(tid(page, 'screen-s03')).toBeVisible();
  }
  if (o.aiConsent) await tid(page, 'consent-ai').click();
  await tid(page, 's03-finish').click();
  await expect(tid(page, 'screen-s06')).toBeVisible();
  await tid(page, 's06-accept').click();
}

export async function readKv<T>(page: Page, key: string): Promise<T | null> {
  const raw = await page.evaluate((k) => localStorage.getItem(`irtiqa:${k}`), key);
  return raw ? (JSON.parse(raw) as T) : null;
}
