import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import postgres from 'postgres';
import { WORD_OF_DAY } from '../packages/content/src/templates';
import { onboard, setNow, tid } from './helpers';
import { TEST_JWT_SECRET } from './playwright.config';

const sql = postgres('postgres://postgres:postgres@localhost:54329/postgres', { max: 1 });
test.afterAll(async () => sql.end());

async function testUser(): Promise<string> {
  const id = randomUUID();
  await sql`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
            values ('00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated', ${id.slice(0, 8) + '@e2e.test'}, '', now(), now(), '', '', '', '')`;
  await sql`insert into public.profiles (user_id, locale, birth_year, country_code) values (${id}, 'fr', 2000, 'FR')`;
  await sql`update public.ai_switches set enabled = true`;
  return new SignJWT({ role: 'authenticated', app_metadata: {} }).setProtectedHeader({ alg: 'HS256' }).setSubject(id).setAudience('authenticated').setIssuedAt().setExpirationTime('30m').sign(new TextEncoder().encode(TEST_JWT_SECRET));
}

test('P8-E1 mot du jour : sans pack → modèle validé, jamais d’erreur', async ({ page }) => {
  await setNow(page, '2026-12-08T10:00:00+01:00');
  await onboard(page, { aiConsent: true });
  const text = await tid(page, 'word-text').innerText();
  expect(WORD_OF_DAY.map((w) => w.fr)).toContain(text);
});

test('P8-E2 assistant sans compte → invitation à créer un compte', async ({ page }) => {
  await onboard(page);
  await page.goto('/assistant');
  await expect(tid(page, 'assistant-blocked')).toBeVisible();
});

test('P8-E3 assistant (jeton de test) : réponse sourcée + avertissement, quota d’essai décrémenté', async ({ page }) => {
  const token = await testUser();
  await onboard(page);
  await page.evaluate((t) => localStorage.setItem('irtiqa:debug.session', t), token);
  await page.goto('/assistant');
  await expect(tid(page, 'assistant-trial')).toContainText('3');
  await tid(page, 'assistant-input').fill('Est-ce que manger de la viande de chameau annule les ablutions ?');
  await tid(page, 'assistant-send').click();
  await expect(tid(page, 'msg-assistant')).toBeVisible();
  await expect(tid(page, 'msg-sources')).toContainText('360');
  await expect(tid(page, 'msg-disclaimer')).toBeVisible();
  await expect(tid(page, 'assistant-trial')).toContainText('2');
});

test('P8-E4 assistant : détresse → écran d’aide, aucun quota consommé', async ({ page }) => {
  const token = await testUser();
  await onboard(page);
  await page.evaluate((t) => localStorage.setItem('irtiqa:debug.session', t), token);
  await page.goto('/assistant');
  await tid(page, 'assistant-input').fill('Je veux mourir, je n’en peux plus');
  await tid(page, 'assistant-send').click();
  await expect(tid(page, 'screen-s20')).toBeVisible();
  await page.goto('/assistant');
  await expect(tid(page, 'assistant-trial')).toContainText('3');
});
