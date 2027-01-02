import { expect, test } from '@playwright/test'

test('Health opens its six pages on a laptop', async ({ page }, testInfo) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.goto('/health')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()

  if (testInfo.project.name === 'mobile') {
    // A phone is pointed to the two apps it logs in.
    await expect(page.getByRole('link', { name: /Macros/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'This week' })).toBeHidden()
    return
  }

  // This week is titled by its dates, such as "28 Dec – 3 Jan".
  await expect(page.getByRole('heading', { name: / – /, level: 1 })).toBeVisible()
  const pages = page.getByRole('navigation', { name: 'Sidebar' })
  await expect(pages.getByRole('link', { name: 'Fitness' })).toBeHidden()
  await pages.getByRole('link', { name: 'Trends' }).click()
  await expect(page.getByRole('heading', { name: 'Trends', level: 1 })).toBeVisible()
  await pages.getByRole('link', { name: 'Plan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Plan', level: 1 })).toBeVisible()
  await pages.getByRole('link', { name: 'History' }).click()
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Fitness' }).click()
  await expect(page).toHaveURL('/health/history/training')
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible()

  await pages.getByRole('link', { name: 'Body' }).click()
  await expect(page.getByRole('heading', { name: 'Body', level: 1 })).toBeVisible()

  await pages.getByRole('link', { name: 'Friends' }).click()
  await expect(page).toHaveURL('/health/friends')
  await expect(page.getByRole('heading', { name: 'Friends', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Invite a friend' })).toBeVisible()
})
