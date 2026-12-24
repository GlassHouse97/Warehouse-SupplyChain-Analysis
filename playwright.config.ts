import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5187'
export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL,
    channel: process.env.LAB_BROWSER || undefined,
    viewport: { width: 1440, height: 920 },
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 5187 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
})
