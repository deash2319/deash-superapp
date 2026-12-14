import { expect, test } from '@playwright/test'

test('a signed-out visitor signs in without leaving the address they opened', async ({ page }) => {
  await page.goto('/fitness')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(page).toHaveURL(/\/fitness$/)

  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('000000')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'did not work' })).toBeVisible()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(page).toHaveURL(/\/fitness$/)

  await page.getByRole('link', { name: 'All apps' }).click()
  await expect(page.getByRole('heading', { name: 'Our mini apps' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Hi, Deon' })).toBeVisible()
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Coming soon' })).toBeVisible()
})

test('each app installs under its own manifest and icon', async ({ page, request }) => {
  await page.goto('/fitness')
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1)
  const manifest = await (await request.get('/manifests/fitness')).json()
  expect(manifest).toMatchObject({ id: '/fitness', start_url: '/fitness', scope: '/fitness' })
  const icon = await request.get('/icons/fitness/180')
  expect(icon.headers()['content-type']).toBe('image/png')
  // An app that ships its own icons serves them as plain files, without sign-in.
  const ownIcon = await request.get('/icons/aligner/180.png')
  expect(ownIcon.headers()['content-type']).toBe('image/png')
  expect((await request.get('/manifests/nothing')).status()).toBe(404)
})

test('an app opened from its own icon hides the way back to the hub', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  // Stands in for an installed icon, which a test browser cannot create.
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (query) =>
      query.includes('standalone') ? ({ matches: true } as MediaQueryList) : real(query)
  })
  await page.goto('/fitness')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'All apps' })).toHaveCount(0)

  await page.goto('/')
  await page
    .getByRole('link', { name: /^Fitness/ })
    .first()
    .click()
  await expect(page.getByRole('link', { name: 'All apps' })).toBeVisible()
})
