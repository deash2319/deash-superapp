import { expect, test } from '@playwright/test'

const FRIENDS_URL = '/api/friends'
const THEIR_KEY = 'k'.repeat(43)

test('a friend’s app connects with an invite and reads only what is switched on', async ({
  page,
  request,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await page.goto('/fitness')
  await page.getByLabel('Email').fill('glass@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('navigation', { name: 'Gym' }).getByRole('link', { name: 'Friends' }).click()
  await expect(page.getByRole('heading', { name: 'Friends', exact: true })).toBeVisible()

  const mine = page.getByRole('region', { name: 'What friends see of me' })
  // `check` and not a tap: the phone and laptop runs share this person, and both want it on.
  await mine.getByRole('switch', { name: 'Workouts' }).check()
  await expect(mine.getByRole('switch', { name: 'Workouts' })).toBeEnabled()

  await page.getByRole('button', { name: 'Invite a friend' }).click()
  await page.getByRole('button', { name: 'Make an invite' }).click()
  const invite = await page.getByLabel('Invite link').inputValue()
  const [address, code] = invite.split('#')
  expect(new URL(address ?? '').pathname).toBe(FRIENDS_URL)

  // From here on, the test is the friend's app. Its own address answers nobody, like an app that is
  // down; a name of its own lets the phone and laptop runs share one fake database.
  const name = `Bee ${test.info().project.name} ${test.info().retry}`
  const connect = {
    fc: 1,
    do: 'connect',
    invite: code,
    name,
    url: 'https://bee.example.com/f',
    key: THEIR_KEY,
  }
  const connected = await request.post(FRIENDS_URL, { data: connect })
  expect(connected.status()).toBe(200)
  const { key } = (await connected.json()) as { key: string }
  expect((await request.post(FRIENDS_URL, { data: connect })).status()).toBe(410)

  const readCard = () => request.get(FRIENDS_URL, { headers: { authorization: `Bearer ${key}` } })
  const card = (await (await readCard()).json()) as Record<string, unknown>
  expect(card).toMatchObject({ fc: 1, app: 'Our Hub', sessions: [] })
  expect(card).not.toHaveProperty('away')
  expect(card.numbers ?? {}).toEqual({})

  await page.reload()
  const friend = page.getByRole('listitem', { name })
  await expect(friend.getByText(/Could not reach their app/)).toBeVisible({ timeout: 15_000 })
  // No friend's key or address in anything the browser was sent.
  const html = await page.content()
  expect(html).not.toContain(THEIR_KEY)
  expect(html).not.toContain('bee.example.com')

  await friend.getByRole('button', { name: /Options for/ }).click()
  await page.getByRole('button', { name: `Remove ${name}` }).click()
  // The sheet closes once the link has ended; until then it hides the list behind it anyway.
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(friend).toBeHidden()
  expect((await readCard()).status()).toBe(401)
})

test('only the friends’ address skips the sign-in, and it says nothing without a key', async ({
  request,
}) => {
  const closed = await request.get(FRIENDS_URL)
  expect(closed.status()).toBe(401)
  expect(await closed.text()).not.toMatch(/Deon|workout|protein/i)
  const wrong = { authorization: `Bearer ${'x'.repeat(43)}` }
  expect((await request.get(FRIENDS_URL, { headers: wrong })).status()).toBe(401)
  // Anything beside it is the sign-in page, as everywhere else.
  for (const path of [`${FRIENDS_URL}/list`, '/fitness/friends']) {
    expect((await request.get(path)).headers()['x-middleware-rewrite']).toBe('/login')
  }
})
