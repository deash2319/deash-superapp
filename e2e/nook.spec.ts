import { expect, test } from '@playwright/test'
import { expectInReach } from './looks'

/** The mobile and desktop runs share the fake database, so each adds a book of its own. */
const newTitle = () =>
  `Book ${Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join('')}`

test('nook: add a book by hand, read on, and finish it', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const title = newTitle()
  await page.goto('/nook')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await page.getByRole('link', { name: 'Add a book' }).click()
  await page.getByRole('button', { name: 'Type it in' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByRole('button', { name: 'Choose a cover' }).click()
  // A plain cover, so the test does not hang on what a catalogue finds.
  await page.getByRole('button', { name: 'Add your own' }).click()
  await page.getByRole('button', { name: 'Use the plain cover' }).click()
  await page.getByLabel('Pages', { exact: true }).fill('200')
  await page.getByText('Reading now', { exact: true }).click()
  await page.getByRole('button', { name: 'Add to Reading now' }).click()

  await page.getByRole('link', { name: `Open ${title}` }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await page.getByRole('button', { name: '+10 pages' }).click()
  await page.getByRole('button', { name: '+1 chapter' }).click()
  await expect(page.getByRole('main').getByText('Chapter 1, page 10')).toBeVisible()

  await page.getByRole('button', { name: 'Add note' }).click()
  const note = page.getByRole('dialog', { name: 'Add a note' })
  await note.getByLabel('The line').fill('A line to keep')
  await note.getByRole('button', { name: 'Save note' }).click()
  await expect(note).toBeHidden()

  // It was saved, not just shown: a fresh load reads it back.
  await page.reload()
  await expect(page.getByText('Chapter 1, page 10', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('“A line to keep”').first()).toBeVisible()

  await page.getByRole('link', { name: 'I finished it' }).click()
  await expect(page.getByRole('heading', { name: 'You finished it' })).toBeVisible()
  const size = page.viewportSize()
  for (const phone of [
    { width: 360, height: 740 },
    { width: 390, height: 800 },
  ]) {
    await page.setViewportSize(phone)
    await expectInReach(page.getByRole('button', { name: 'Save' }))
    await expectInReach(page.getByRole('switch', { name: 'can see this' }))
  }
  // Too short for all of it: Save waits at the end, and does not lie over the switch.
  await page.setViewportSize({ width: 375, height: 667 })
  await page.getByRole('switch', { name: 'can see this' }).scrollIntoViewIfNeeded()
  await expectInReach(page.getByRole('switch', { name: 'can see this' }))
  if (size) await page.setViewportSize(size)
  await page.getByLabel('Stars').fill('8')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/nook\/stats$/)
  await expect(page.getByRole('link', { name: title }).first()).toBeVisible()
})

test('nook: installs with its own icons', async ({ request }) => {
  const manifest = await (await request.get('/manifests/nook')).json()
  expect(manifest).toMatchObject({ id: '/nook', start_url: '/nook', name: 'Nook' })
  const icon = await request.get('/icons/nook/512.png')
  expect(icon.headers()['content-type']).toBe('image/png')
})
