import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5189';
export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL,
    reducedMotion: 'reduce',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5189 --strictPort',
    url: baseURL,
    env: { VITE_TURNSTILE_SITE_KEY: 'local-test-fixture' },
  },
});
