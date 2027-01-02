import { expect, test, type Page } from '@playwright/test'

test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')

const signIn = async (page: Page, path: string) => {
  await page.goto(path)
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

// The mobile and desktop runs share the fake database, so each names a note of its own.
test('feedback: a note written on the hub shows under its app, and keeps an edited remark when closed', async ({
  page,
}, testInfo) => {
  const body = `Show tides, ${testInfo.project.name} ${Date.now()}`
  await signIn(page, '/feedback')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('combobox', { name: 'App' }).selectOption('calendar')
  await page.getByRole('textbox', { name: 'Note' }).fill(body)
  await page.getByRole('button', { name: 'Save note' }).click()

  const row = page
    .getByRole('region', { name: /^Calendar/ })
    .getByRole('button', { name: new RegExp(body) })
  await expect(row).toBeVisible()
  expect((await row.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  // Nothing may be wider than the window, or the page scrolls sideways on a phone.
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
  await row.click()
  const sheet = page.getByRole('dialog', { name: 'Idea note' })
  await sheet.getByRole('button', { name: 'Edit note' }).click()
  await sheet.getByRole('textbox', { name: /^Remark/ }).fill(`Done for ${body}`)
  await sheet.getByRole('button', { name: 'Save changes' }).click()
  await sheet.getByRole('button', { name: 'Close note' }).click()

  await expect(sheet).toBeHidden()
  await page.getByRole('tab', { name: /^Closed/ }).click()
  await expect(row.getByText(`Done for ${body}`)).toBeVisible()
})

test('feedback: Health opens its notes in a panel on the right', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Health is for a laptop')
  await signIn(page, '/health')
  await page.getByRole('button', { name: 'Feedback', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Feedback' })
  await expect(panel.getByRole('tab', { name: /^Open/ })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Write a note' })).toBeVisible()
})
