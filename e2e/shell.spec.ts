import { expect, test } from '@playwright/test'

test('a signed-out visitor is asked to sign in and keeps their destination', async ({ page }) => {
  await page.goto('/macros')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(page).toHaveURL(/\/login\?next=%2Fmacros$/)
})
