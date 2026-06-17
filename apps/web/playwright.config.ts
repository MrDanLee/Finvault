import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración de Playwright para tests E2E (navegador real).
 *
 * Por defecto apunta a un servidor local; en CI se apunta a staging vía
 * `PLAYWRIGHT_BASE_URL`. Reintenta en CI para amortiguar flakiness de red.
 */
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
