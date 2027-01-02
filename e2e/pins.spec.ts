import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

const DATABASE = 'http://localhost:54999/rest/v1'
/** The household of one@test.local in `fake-supabase.mjs`. */
const HOUSEHOLD = '33333333-3333-3333-3333-333333333333'

/** A place as Claude would have left it, waiting in New. */
const waitingPlace = (name: string) => ({
  id: randomUUID(),
  household_id: HOUSEHOLD,
  status: 'waiting',
  section: 'eat',
  kind: 'cafe',
  name,
  summary: 'Coffee and small cakes.',
  country: 'SG',
  city: 'Singapore',
  area: 'Kallang',
  address: '1 Made-up Road',
  postal_code: '338000',
  latitude: 1.307,
  longitude: 103.869,
  google_place_id: null,
  cuisines: ['Coffee'],
  price_low_cents: 1000,
  price_high_cents: 2000,
  currency: 'SGD',
  price_sgd_cents: 1500,
  hours: null,
  hours_checked_on: null,
  vibes: [],
  warnings: [],
  key_points: [],
  unsure: ['price'],
  closure: 'open',
  closure_checked_on: null,
  cover_still_id: null,
  decided_by: null,
  decided_at: null,
  created_by: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  is_deleted: false,
})

test('pins: check a waiting place, correct its price and approve it', async ({ page, request }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const name = `Cafe ${randomUUID().slice(0, 6)}`
  const added = await request.post(`${DATABASE}/places`, {
    headers: { 'content-profile': 'pins' },
    data: waitingPlace(name),
  })
  expect(added.ok()).toBe(true)

  await page.goto('/pins/new')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()

  const row = page.getByRole('listitem').filter({ hasText: name })
  await expect(row.getByText('Not sure about the price')).toBeVisible()
  await row.getByRole('button', { expanded: false }).click()
  await row.getByLabel('Price', { exact: true }).fill('25')
  await row.getByLabel('Price, to').fill('35')
  await row.getByRole('button', { name: `Approve ${name}` }).click()
  await expect(page.getByText(`${name} added to Eat`)).toBeVisible()
  await expect(row).toBeHidden()

  // It was saved, not just shown: a fresh load leaves it out of New.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'New' })).toBeVisible()
  await expect(page.getByText(name)).toBeHidden()
})

test('pins: installs with its own icons', async ({ request }) => {
  const manifest = await (await request.get('/manifests/pins')).json()
  expect(manifest).toMatchObject({ id: '/pins', start_url: '/pins', name: 'Places' })
  const icon = await request.get('/icons/pins/512.png')
  expect(icon.headers()['content-type']).toBe('image/png')
})
