import { expect, test } from '@playwright/test'

test('the Gym app saves to the database and moves between its tabs', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.goto('/fitness')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()

  const tabs = page.getByRole('navigation', { name: 'Gym' })
  await tabs.getByRole('link', { name: 'Me' }).click()
  const weight = page.getByRole('region', { name: 'Body weight' })
  await weight.getByRole('button', { name: 'Log' }).click()
  const form = page.getByRole('form', { name: 'Body weight' })
  await form.getByLabel('Weight (kg)').fill('71.5')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(weight.getByText('71.5 kg')).toBeVisible()

  // A fresh load reads the weight back from the database, not from the browser.
  await page.reload()
  const weightAgain = page.getByRole('region', { name: 'Body weight' })
  await expect(weightAgain.getByText('71.5 kg')).toBeVisible()

  await tabs.getByRole('link', { name: 'History' }).click()
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()
  await tabs.getByRole('link', { name: 'Plan' }).click()
  await expect(page.getByRole('heading', { name: 'Plan' })).toBeVisible()
  await tabs.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
})

test('the Fitness app installs with its own icons', async ({ request }) => {
  const manifest = await (await request.get('/manifests/fitness')).json()
  expect(manifest).toMatchObject({ id: '/fitness', start_url: '/fitness', name: 'Fitness' })
  const icon = await request.get('/icons/fitness/512.png')
  expect(icon.headers()['content-type']).toBe('image/png')
})
