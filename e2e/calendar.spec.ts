import { expect, test } from '@playwright/test'

test('calendar: sign in, add an event from the quick-add bar, and find it again after a reload', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.goto('/calendar')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()

  // With Supabase set up (here, the fake one) the calendar starts empty; the household's
  // badges are made on first open from the members' names.
  await expect(page.getByRole('heading', { name: "deash's cal!" })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit badge deon' })).toBeVisible()
  await expect(page.getByText('Sample data, kept in this browser only.')).toBeHidden()

  // The mobile and desktop runs share the fake database, so each adds an event of its own.
  const tag = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join('')
  const added = new RegExp(`^board games ${tag}, 8pm`)
  await page.getByLabel('Add or cancel an event').fill(`board games ${tag} tomorrow 8pm`)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('button', { name: added })).toBeVisible()

  // It was saved, not just shown: a fresh load reads it back from the database.
  await page.reload()
  await expect(page.getByRole('button', { name: added })).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Calendar views' })
    .getByRole('link', { name: 'Week' })
    .click()
  await expect(page).toHaveURL(/\/calendar\/week$/)
  await expect(page.getByRole('button', { name: new RegExp(`board games ${tag}`) })).toBeVisible()
})
