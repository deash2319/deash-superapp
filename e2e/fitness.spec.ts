import { expect, test } from '@playwright/test'

test('the Gym app logs a set and moves between its tabs', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.goto('/fitness')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()

  const bench = page.getByRole('region', { name: 'Bench press' })
  await bench.getByRole('button', { name: /^Log set 3/ }).click()
  await expect(bench.getByRole('listitem').filter({ hasText: 'Set 3 done' })).toBeVisible()
  await expect(page.getByRole('timer', { name: 'Rest' })).toBeVisible()

  const tabs = page.getByRole('navigation', { name: 'Gym' })
  await tabs.getByRole('link', { name: 'History' }).click()
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
  await tabs.getByRole('link', { name: 'Plan' }).click()
  await expect(page.getByRole('heading', { name: 'Push, pull, legs' })).toBeVisible()
  await tabs.getByRole('link', { name: 'Me' }).click()
  await expect(page.getByRole('heading', { name: '3-rep maxes' })).toBeVisible()
})

test('the Gym app installs with its own icons', async ({ request }) => {
  const manifest = await (await request.get('/manifests/fitness')).json()
  expect(manifest).toMatchObject({ id: '/fitness', start_url: '/fitness', name: 'Gym' })
  const icon = await request.get('/icons/fitness/512.png')
  expect(icon.headers()['content-type']).toBe('image/png')
})
