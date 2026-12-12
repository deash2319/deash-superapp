import { expect, test } from '@playwright/test'

test('calendar: sign in, add an event from the quick-add bar, see it on the agenda', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.goto('/calendar')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()

  // The sample data has things the other person added, so that sheet opens first.
  await page.getByRole('button', { name: 'Acknowledge all' }).click()
  await expect(page.getByRole('heading', { name: "deash's cal!" })).toBeVisible()

  await page.getByLabel('Add or cancel an event').fill('board games tomorrow 8pm')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('button', { name: /^board games, 8pm/ })).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Calendar views' })
    .getByRole('link', { name: 'Week' })
    .click()
  await expect(page).toHaveURL(/\/calendar\/week$/)
  await expect(page.getByRole('button', { name: /board games/ })).toBeVisible()
})
