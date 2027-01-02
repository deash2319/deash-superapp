import { defineConfig, devices } from '@playwright/test'

/** Set `PLAYWRIGHT_BASE_URL` to test a deployed preview instead of a local build. */
const previewUrl = process.env.PLAYWRIGHT_BASE_URL

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: previewUrl ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    // Gets automated visitors past Vercel's sign-in on preview deployments.
    extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
      ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
      : {},
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: previewUrl
    ? undefined
    : [
        { command: 'node e2e/fake-supabase.mjs', port: 54999, reuseExistingServer: false },
        {
          // Built here because the Supabase address is fixed into the bundle at build time.
          command: 'pnpm build && pnpm start',
          url: 'http://localhost:3000/manifests/shell',
          timeout: 240_000,
          reuseExistingServer: false,
          env: {
            NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54999',
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test-key',
            // The fake server takes any key. Friends' apps are answered with it (ADR-0029).
            SUPABASE_SECRET_KEY: 'test-secret',
          },
        },
      ],
})
