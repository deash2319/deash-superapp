import { expect, test, type Page } from '@playwright/test'

test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')

const signIn = async (page: Page, path: string) => {
  await page.goto(path)
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

const order = (page: Page) =>
  page
    .getByRole('list', { name: 'Widgets' })
    .locator('[data-widget]:visible')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-widget')))

// Mobile and desktop share one fake person, and each has its own arrangement and style, as in
// real life. So the two runs never see each other's changes.
test('hub: arrange the home page and find it the same after a reload', async ({ page }) => {
  await signIn(page, '/')
  await expect(page.getByRole('heading', { name: 'Hi, Deon' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit home' }).locator('visible=true').click()

  await page.getByRole('button', { name: 'Move Ask about our data earlier' }).click()
  await page.getByRole('button', { name: 'Remove Money' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  const arranged = await order(page)
  expect(arranged).not.toContain('money.link')

  await expect
    .poll(async () => {
      await page.reload()
      await expect(page.getByRole('heading', { name: 'Hi, Deon' })).toBeVisible()
      return order(page)
    })
    .toEqual(arranged)

  await page.getByRole('button', { name: 'Edit home' }).locator('visible=true').click()
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(
    page
      .getByRole('link', { name: /^Money/ })
      .locator('visible=true')
      .last(),
  ).toBeVisible()
})

test('hub: Glass is set for one screen and is there from the first paint', async ({
  page,
}, testInfo) => {
  const here = testInfo.project.name === 'desktop' ? 'laptop' : 'phone'
  await signIn(page, '/settings')
  await page
    .getByRole('group', { name: `Style on ${here}` })
    .getByText('Glass')
    .click()
  await expect(page.locator('html')).toHaveAttribute('data-hub-style', 'glass')
  await expect(page.getByRole('group', { name: 'Glass backdrop' })).toBeVisible()

  await page.goto('/', { waitUntil: 'commit' })
  await expect(page.locator('html')).toHaveAttribute('data-hub-style', 'glass')
  await page.goto('/settings')
  await page
    .getByRole('group', { name: `Style on ${here}` })
    .getByText('Classic')
    .click()
  await expect(page.locator('html')).toHaveAttribute('data-hub-style', 'classic')
})

test('hub: add a widget, use it, and find what it saved after a reload', async ({ page }) => {
  await signIn(page, '/')
  await expect(page.getByRole('heading', { name: 'Hi, Deon' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit home' }).locator('visible=true').click()
  await page.getByRole('button', { name: 'Add widget' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Mood/ }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Done' }).click()

  // Both runs are the same fake person on the same day, so start from whichever face is there.
  const great = page.getByRole('button', { name: 'Great' })
  await expect(great).toBeVisible()
  const wasPicked = (await great.getAttribute('aria-pressed')) === 'true'
  await great.click()
  await expect(great).toHaveAttribute('aria-pressed', String(!wasPicked))
  await expect
    .poll(async () => {
      await page.reload()
      await expect(great).toBeVisible()
      return great.getAttribute('aria-pressed')
    })
    .toBe(String(!wasPicked))
})
