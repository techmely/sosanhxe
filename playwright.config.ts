import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: { baseURL: 'http://localhost:4321/sosanhxe/', trace: 'retain-on-failure' },
  webServer: { command: 'npx astro preview --port 4321', url: 'http://localhost:4321/sosanhxe/', reuseExistingServer: true, timeout: 60_000 },
  projects: [{ name: 'mobile', use: { viewport: { width: 390, height: 844 } } }],
});
