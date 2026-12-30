import { expect, test, type Page } from '@playwright/test'

const signIn = async (page: Page) => {
  await page.goto('/calendar')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: "deash's cal!" })).toBeVisible()
}

/** The server's answer to a change, so a reload after it reads what was kept. */
const saved = (page: Page) =>
  page.waitForResponse((response) => response.request().method() === 'POST' && response.ok())

/** The mobile and desktop runs share the fake database, so each names events of its own. */
const newTag = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join('')

test('calendar: sign in, add an event from the quick-add bar, and find it again after a reload', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await signIn(page)

  // With Supabase set up (here, the fake one) the calendar starts empty; the household's
  // badges are made on first open from the members' names.
  await expect(page.getByRole('button', { name: 'Edit badge deon' })).toBeVisible()
  await expect(page.getByText('Sample data, kept in this browser only.')).toBeHidden()

  const tag = newTag()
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

test('calendar: delete one day of a repeat, undo it, and undo an edit with the sheet open', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await signIn(page)
  const title = `stretching ${newTag()}`
  await page.getByLabel('Add or cancel an event').fill(`${title} daily 8pm`)
  await page.getByRole('button', { name: 'Add', exact: true }).click()

  const tomorrow = page.getByRole('region', { name: 'Tomorrow' })
  const row = tomorrow.getByRole('button', { name: new RegExp(`^${title}, 8pm`) })
  await expect(row).toBeVisible()

  // The ✕ on a repeat asks first, and takes out only the day it was tapped on.
  await tomorrow.getByRole('button', { name: `Delete ${title}` }).click()
  await page.getByRole('button', { name: /^Just this one/ }).click()
  await expect(row).toBeHidden()
  await expect(page.getByRole('button', { name: new RegExp(`^${title}, 8pm`) })).not.toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row).toBeVisible()

  // The sheet is still open after Save, so the message's Undo has to be pressable over it.
  await row.click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Title').fill(`${title} long`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Save' }).click()])
  await expect(page.getByRole('dialog', { name: `${title} long` })).toBeVisible()
  const undo = page
    .locator('[data-sonner-toast]', { hasText: `Saved ${title} long` })
    .getByRole('button', { name: 'Undo', includeHidden: true })
  await Promise.all([saved(page), undo.click()])
  await expect(page.getByRole('dialog', { name: title, exact: true })).toBeVisible()

  // Kept, not just shown.
  await page.reload()
  await expect(row).toBeVisible()
})

test('calendar: an open calendar shows what was changed on the other phone, and keeps what is typed', async ({
  page,
  browser,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  // The clock can be moved on, as reads are at least 15 seconds apart.
  await page.clock.install()
  await signIn(page)
  const title = `picnic ${newTag()}`
  await page.getByLabel('Add or cancel an event').fill(`${title} tomorrow 4pm`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Add', exact: true }).click()])
  await expect(page.getByRole('button', { name: new RegExp(`^${title}, 4pm`) })).toBeVisible()
  await page.getByLabel('Add or cancel an event').fill('half a line')

  const otherPhone = await browser.newContext()
  const other = await otherPhone.newPage()
  await signIn(other)
  await other.getByRole('button', { name: new RegExp(`^${title}, 4pm`) }).click()
  await other.getByRole('button', { name: 'Edit', exact: true }).click()
  await other.getByLabel('Title').fill(`${title} by the sea`)
  await Promise.all([saved(other), other.getByRole('button', { name: 'Save' }).click()])
  await otherPhone.close()

  // Still the old title, until this phone comes back to the app.
  const changed = page.getByRole('button', { name: new RegExp(`^${title} by the sea, 4pm`) })
  await expect(changed).toBeHidden()
  await page.clock.fastForward(20_000)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(changed).toBeVisible()
  await expect(page.getByLabel('Add or cancel an event')).toHaveValue('half a line')
})
