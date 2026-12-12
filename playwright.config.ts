import { defineConfig, devices } from '@playwright/test'

/** Set `PLAYWRIGHT_BASE_URL` to test a deployed preview instead of a local build. */
const previewUrl = process.env.PLAYWRIGHT_BASE_URL

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: previewUrl ?? 'http://localhost:3000', trace: 'on-first-retry' },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'] } }],
  webServer: previewUrl
    ? undefined
    : {
        command: 'pnpm start',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
      },
})
