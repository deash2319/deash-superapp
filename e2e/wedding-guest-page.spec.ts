import { expect, test, type Page } from '@playwright/test'

/**
 * The guest page with the three test codes (plan of 20 Dec). It needs the real `wedding_public`
 * functions, which the local fake Supabase doesn't have, so it runs against a deployed preview
 * or production with the test guests seeded (`select wedding.seed_test_guests();`):
 *   PLAYWRIGHT_BASE_URL=https://… pnpm test:e2e e2e/wedding-guest-page.spec.ts
 * The functions themselves are tested in supabase/tests/wedding/003-wedding-public-functions.
 */
test.skip(!process.env.PLAYWRIGHT_BASE_URL, 'needs a deployed site with the test guests seeded')
test.describe.configure({ mode: 'serial' })
// One phone only: the wrong-code test locks this computer out for 15 minutes, by design.
test.beforeEach(({}, testInfo) =>
  test.skip(testInfo.project.name !== 'mobile', 'runs on the phone project'),
)

const enter = async (page: Page, code: string) => {
  await page.goto('/rsvp')
  await page.getByLabel('Your code').fill(code)
  await page.getByRole('button', { name: 'Open my page' }).click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Deon & Ash')
}

const card = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, level: 3 }) })

/** One person's church or dinner block: church and dinner are answered apart (ADR-0020). */
const block = (page: Page, name: string, event: 'church' | 'dinner') =>
  card(page, name).getByRole('group', { name: `Is ${name} coming to ${event}?` })

test('TestFamily1 answers church and dinner for the whole family', async ({ page }) => {
  await enter(page, 'testfamily1')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Uncle Ben! (test greeting)')
  const mayChurch = block(page, 'Auntie May Test', 'church')
  await mayChurch.getByRole('button', { name: 'Maybe' }).click()
  await mayChurch.getByLabel('Check back with me in').selectOption({ label: 'June 2027' })
  await block(page, 'Auntie May Test', 'dinner').getByRole('button', { name: 'No' }).click()
  await block(page, 'Leo Test', 'church').getByRole('button', { name: 'Yes' }).click()
  await block(page, 'Leo Test', 'dinner').getByRole('button', { name: 'Maybe' }).click()

  await page.reload()
  await expect(mayChurch.getByRole('button', { name: 'Maybe' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(mayChurch.getByLabel('Check back with me in')).toHaveValue('2027-06-01')
  await expect(
    block(page, 'Auntie May Test', 'dinner').getByRole('button', { name: 'No' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(card(page, 'Auntie May Test')).toContainText('Answered by Uncle Ben Test')
  await expect(
    block(page, 'Leo Test', 'dinner').getByRole('button', { name: 'Maybe' }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('second visit shows welcome back with the last answers', async ({ page }) => {
  await enter(page, 'TestFamily1')
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Welcome back!')
})

test('TestClose1 sees Jo, not the family', async ({ page }) => {
  await enter(page, 'TestClose1')
  const rsvp = page.getByRole('region', { name: 'Your RSVP' })
  await expect(rsvp).toContainText('Jo Test')
  await expect(rsvp).not.toContainText('Uncle Ben')
})

test('TestFriend1 sees church only and no dinner', async ({ page }) => {
  await enter(page, 'TestFriend1')
  await expect(page.getByText('⛪ Church ceremony')).toBeVisible()
  await expect(page.getByText('🍽 Dinner')).toHaveCount(0)
  await page.getByRole('button', { name: 'Not you? Leave' }).click()
  await expect(page.getByLabel('Your code')).toBeVisible()
})

test('wrong code eleven times shows the wait message', async ({ page }) => {
  await page.goto('/rsvp')
  for (let tries = 0; tries < 11; tries++) {
    await page.getByLabel('Your code').fill(`Wrong${tries}`)
    await page.getByRole('button', { name: 'Open my page' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
  }
  await expect(page.getByRole('alert')).toContainText('Too many tries — wait a few minutes')
})
