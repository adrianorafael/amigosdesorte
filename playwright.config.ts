import { defineConfig, devices } from '@playwright/test';

/**
 * E2E contra o app local (`npm run dev`) e o Supabase local, com os usuários de teste
 * do seed (`npm run db:seed -- --com-exemplos`). Login por /entrar-de-teste.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  use: { baseURL: process.env.E2E_URL ?? 'http://localhost:3000', ...devices['Pixel 7'] },
  webServer: process.env.E2E_URL ? undefined : { command: 'npm run dev', url: 'http://localhost:3000', reuseExistingServer: true, timeout: 120_000 },
});
