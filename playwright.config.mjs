import { defineConfig } from '@playwright/test'

const canal = process.env.RUNNING_BROWSER_CHANNEL
const baseURL = 'http://127.0.0.1:8080'

export default defineConfig({
  testDir: './tests/browser',
  timeout: 60_000,
  expect: { timeout: 40_000 },
  workers: 1,
  use: { baseURL, channel: canal, trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/preview.mjs', url: baseURL },
})
