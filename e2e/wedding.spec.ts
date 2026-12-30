import { expect, test } from '@playwright/test'

test('the Wedding Planner saves guests and seats to the database', async ({ page }, testInfo) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  // The fake database is shared by every project and retry, so each run uses its own names.
  const run = `${testInfo.project.name} ${testInfo.retry}`
  const guestName = `Guest ${run}`
  const tableName = `Table ${run}`

  await page.goto('/wedding')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  // On desktop the sidebar shows the same tabs as the bottom bar (ADR-0021), so both are named
  // "Wedding Planner"; use the sidebar's there and the bar on phones.
  const tabs =
    testInfo.project.name === 'desktop'
      ? page
          .getByRole('navigation', { name: 'Sidebar' })
          .getByRole('navigation', { name: 'Wedding Planner' })
      : page.getByRole('navigation', { name: 'Wedding Planner' })
  await expect(tabs).toBeVisible()
  await tabs.getByRole('link', { name: 'Guests' }).click()
  // On desktop "+ Add guest" opens the form in a panel beside the list (ADR-0021).
  const isDesktop = testInfo.project.name === 'desktop'
  await page.getByRole(isDesktop ? 'button' : 'link', { name: '+ Add guest' }).click()
  await page.getByLabel('Name', { exact: true }).fill(guestName)
  await page.getByRole('button', { name: 'Save guest' }).click()
  await expect(page.getByRole('heading', { name: 'Guest list', level: 1 })).toBeVisible()
  await expect(page.getByText(guestName).first()).toBeVisible()

  await tabs.getByRole('link', { name: 'Seating' }).click()
  await page.getByRole(isDesktop ? 'button' : 'link', { name: '+ Add table' }).click()
  await page.getByLabel('Table name').fill(tableName)
  await page.getByRole('button', { name: 'Save table' }).click()
  await expect(page.getByRole('heading', { name: tableName, level: 2 })).toBeVisible()
  await page.getByRole('button', { name: guestName, exact: true }).click()
  // Phones pick the table in a sheet; on desktop each table card offers the seat (ADR-0021).
  if (isDesktop) {
    await page
      .getByRole('list', { name: 'Tables' })
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: tableName }) })
      .getByRole('button', { name: `Seat ${guestName} here` })
      .click()
  } else {
    await page.getByRole('dialog').getByRole('button', { name: tableName }).click()
  }
  // Said once the seat is saved. On phones the open sheet hides the page behind it, so the guest
  // leaving the list says nothing yet, and a reload could stop the save on its way.
  await expect(page.getByText(`${guestName} is at ${tableName}`)).toBeVisible()
  await expect(page.getByRole('button', { name: guestName, exact: true })).toHaveCount(0)

  // A fresh load reads the guest and the seat back from the database, not from the browser.
  await page.reload()
  const table = page
    .getByRole('list', { name: 'Tables' })
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: tableName }) })
  await expect(table).toContainText(guestName)
  await expect(table).toContainText('1 of 6 seats')

  // The dinner plan: moving them to the Waitlist frees their seat, and survives a reload.
  await tabs.getByRole('link', { name: 'Guests' }).click()
  await page.getByRole('link', { name: 'Dinner plan' }).click()
  const plan = page.getByRole('group', { name: `Dinner plan for ${guestName}` })
  await plan.getByRole('button', { name: 'Waitlist' }).click()
  await expect(plan.getByRole('button', { name: 'Waitlist' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(
    page
      .getByRole('group', { name: `Dinner plan for ${guestName}` })
      .getByRole('button', { name: 'Waitlist' }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('the Wedding Planner installs with its own icons', async ({ request }) => {
  const manifest = await (await request.get('/manifests/wedding')).json()
  expect(manifest).toMatchObject({ id: '/wedding', start_url: '/wedding' })
  const icon = await request.get('/icons/wedding/512.png')
  expect(icon.headers()['content-type']).toBe('image/png')
})
