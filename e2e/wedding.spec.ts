import { expect, test } from '@playwright/test'

test('the Wedding Planner saves guests and seats to the database', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.goto('/wedding')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('No guests yet')).toBeVisible()

  const tabs = page.getByRole('navigation', { name: 'Wedding Planner' })
  await tabs.getByRole('link', { name: 'Guests' }).click()
  await page.getByRole('link', { name: '+ Add guest' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Sample Guest')
  await page.getByRole('button', { name: 'Save guest' }).click()
  await expect(page.getByRole('heading', { name: 'Guests', level: 1 })).toBeVisible()
  await expect(page.getByText('Sample Guest')).toBeVisible()

  await tabs.getByRole('link', { name: 'Seating' }).click()
  await page.getByRole('link', { name: '+ Add table' }).click()
  await page.getByRole('button', { name: 'Save table' }).click()
  await expect(page.getByRole('heading', { name: 'Table 1', level: 2 })).toBeVisible()
  await page.getByRole('button', { name: 'Sample Guest' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Table 1/ })
    .click()
  await expect(page.getByRole('heading', { name: /Not seated yet/ })).toHaveCount(0)

  // A fresh load reads the guest and the seat back from the database, not from the browser.
  await page.reload()
  const table = page.getByRole('list', { name: 'Tables' }).getByRole('listitem')
  await expect(table).toContainText('Sample Guest')
  await expect(table).toContainText('1 of 6 seats')
})

test('the Wedding Planner installs with its own icons', async ({ request }) => {
  const manifest = await (await request.get('/manifests/wedding')).json()
  expect(manifest).toMatchObject({ id: '/wedding', start_url: '/wedding' })
  const icon = await request.get('/icons/wedding/512.png')
  expect(icon.headers()['content-type']).toBe('image/png')
})
