import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // false = tests within each suite file run sequentially (preserves dependent state)
  // parallel happens at the project level: 3 suites × 3 workers = all run simultaneously
  fullyParallel: false,
  timeout: 60000, // 60s timeout per test
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Sequential execution to prevent database state collision/contention
  reporter: [
    ['list'],
    ['html'],
    ['json', { outputFile: '../logs/playwright-results.json' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    navigationTimeout: 45000, // 45s for slow dev server initial compilation
    actionTimeout: 15000,
  },
  expect: {
    timeout: 15000,
  },
  projects: [
    {
      // Auth suite — tests login/logout flows from scratch; must stay sequential within
      name: 'auth-suite',
      testMatch: '**/auth.e2e.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Pets suite — isolated browser context; no session bleed from auth-suite
      name: 'pets-suite',
      testMatch: '**/pets.e2e.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Social suite — isolated browser context; runs in parallel with auth + pets
      name: 'social-suite',
      testMatch: '**/social.e2e.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Matchmaking suite
      name: 'matchmaking-suite',
      testMatch: '**/matchmaking.e2e.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Messages & Socket.IO suite
      name: 'messages-suite',
      testMatch: '**/messages.e2e.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
