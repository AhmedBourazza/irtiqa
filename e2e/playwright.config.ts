/**
 * Parcours e2e WEB (aperçu react-native-web) — Phases 1 à 8.
 * Démarre l'API locale (secret de TEST, base Docker locale, CORS local) et le serveur Expo web en mode dev
 * (horloge simulée `debug.now` active uniquement en dev). Les parcours natifs (Maestro / Android) restent à faire sur appareil.
 */
import { defineConfig } from '@playwright/test';

export const API_PORT = 8787;
export const TEST_JWT_SECRET = 'test-secret-only-for-local-tests-0123456789';

export default defineConfig({
  testDir: '.',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'results.json' }]],
  use: {
    baseURL: 'http://localhost:8081',
    channel: process.env.PW_CHANNEL ?? 'chrome',
    timezoneId: 'Europe/Paris',
    locale: 'fr-FR',
    viewport: { width: 420, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node apps/api/dist/main.js',
      cwd: '..',
      port: API_PORT,
      reuseExistingServer: true,
      env: {
        PORT: String(API_PORT),
        APP_ENV: 'local',
        DATABASE_URL: 'postgres://postgres:postgres@localhost:54329/postgres',
        SUPABASE_JWT_SECRET: TEST_JWT_SECRET,
        DELETION_HASH_PEPPER: 'pepper-de-test',
        CORS_ORIGINS: 'http://localhost:8081',
        QURAN_UPSTREAM: 'http://127.0.0.1:9',
        RATE_LIMIT_PER_MINUTE: '10000',
      },
    },
    {
      command: 'npx expo start --web --port 8081',
      cwd: '../apps/mobile',
      url: 'http://localhost:8081',
      timeout: 240_000,
      reuseExistingServer: true,
      env: { CI: '1', BROWSER: 'none', EXPO_PUBLIC_API_URL: `http://localhost:${API_PORT}` },
    },
  ],
});
