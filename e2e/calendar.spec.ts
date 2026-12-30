import { expect, test, type Page } from '@playwright/test'

/** From here on the calendar shows its laptop screens (ADR-0021). */
const isLaptop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024

/** An open event: a sheet on the phone, a panel beside the list on a laptop. */
const opened = (page: Page, name: string) =>
  page.getByRole(isLaptop(page) ? 'region' : 'dialog', { name, exact: true })

const signIn = async (page: Page) => {
  await page.goto('/calendar')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: "deash's cal!" })).toBeVisible()
}

/** The server's answer to a change, so a reload after it reads what was kept. */
const saved = (page: Page) =>
  page.waitForResponse((response) => response.request().method() === 'POST' && response.ok())

/** The mobile and desktop runs share the fake database, so each names events of its own. */
const newTag = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join('')

/**
 * A day of a test's own, one to eleven months from now, as it is typed and as addresses have it.
 * On a day that every test adds to, a plan can end up behind "+2 more".
 */
const quietDay = () => {
  const [random = 0] = crypto.getRandomValues(new Uint16Array(1))
  const day = new Date()
  day.setDate(day.getDate() + 30 + (random % 300))
  // Never a Sunday, so that a week has a day after it.
  if (day.getDay() === 0) day.setDate(day.getDate() + 1)
  const key = [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')
  return { key, typed: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
}

test('calendar: sign in, add an event from the quick-add bar, and find it again after a reload', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await signIn(page)

  // With Supabase set up (here, the fake one) the calendar starts empty; the household's
  // badges are made on first open from the members' names.
  await expect(page.getByRole('button', { name: 'deon', exact: true })).toBeVisible()
  await expect(page.getByText('Sample data, kept in this browser only.')).toBeHidden()

  const tag = newTag()
  const day = quietDay()
  const added = new RegExp(`^board games ${tag}, 8pm`)
  await page.getByLabel('Add or cancel an event').fill(`board games ${tag} ${day.typed} 8pm`)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('button', { name: added })).toBeVisible()

  // It was saved, not just shown: a fresh load reads it back from the database.
  await page.reload()
  await expect(page.getByRole('button', { name: added })).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Calendar views' })
    .getByRole('link', { name: 'Week' })
    .click()
  await expect(page).toHaveURL(/\/calendar\/week$/)
  await page.goto(`/calendar/week?week=${day.key}`)
  await expect(page.getByRole('button', { name: new RegExp(`board games ${tag}`) })).toBeVisible()
})

test('calendar: delete one day of a repeat, undo it, and undo an edit with the sheet open', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await signIn(page)
  const title = `stretching ${newTag()}`
  await page.getByLabel('Add or cancel an event').fill(`${title} daily 8pm`)
  await page.getByRole('button', { name: 'Add', exact: true }).click()

  const tomorrow = page.getByRole('region', { name: 'Tomorrow' })
  const row = tomorrow.getByRole('button', { name: new RegExp(`^${title}, 8pm`) })
  await expect(row).toBeVisible()

  // The ✕ on a repeat asks first, and takes out only the day it was tapped on. A laptop's rows
  // have no ✕: the panel has the two choices.
  if (isLaptop(page)) {
    await row.click()
    await opened(page, title).getByRole('button', { name: 'Delete this one' }).click()
  } else {
    await tomorrow.getByRole('button', { name: `Delete ${title}` }).click()
    await page.getByRole('button', { name: /^Just this one/ }).click()
  }
  await expect(row).toBeHidden()
  await expect(page.getByRole('button', { name: new RegExp(`^${title}, 8pm`) })).not.toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row).toBeVisible()

  // It is still open after Save, so the message's Undo has to be pressable over it.
  await row.click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Title').fill(`${title} long`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Save' }).click()])
  await expect(opened(page, `${title} long`)).toBeVisible()
  const undo = page
    .locator('[data-sonner-toast]', { hasText: `Saved ${title} long` })
    .getByRole('button', { name: 'Undo', includeHidden: true })
  await Promise.all([saved(page), undo.click()])
  await expect(opened(page, title)).toBeVisible()

  // Kept, not just shown.
  await page.reload()
  await expect(row).toBeVisible()
})

test('calendar: an open calendar shows what was changed on the other phone, and keeps what is typed', async ({
  page,
  browser,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  // The clock can be moved on, as reads are at least 15 seconds apart.
  await page.clock.install()
  await signIn(page)
  const title = `picnic ${newTag()}`
  await page.getByLabel('Add or cancel an event').fill(`${title} tomorrow 4pm`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Add', exact: true }).click()])
  await expect(page.getByRole('button', { name: new RegExp(`^${title}, 4pm`) })).toBeVisible()
  await page.getByLabel('Add or cancel an event').fill('half a line')

  const otherPhone = await browser.newContext()
  const other = await otherPhone.newPage()
  await signIn(other)
  await other.getByRole('button', { name: new RegExp(`^${title}, 4pm`) }).click()
  await other.getByRole('button', { name: 'Edit', exact: true }).click()
  await other.getByLabel('Title').fill(`${title} by the sea`)
  await Promise.all([saved(other), other.getByRole('button', { name: 'Save' }).click()])
  await otherPhone.close()

  // Still the old title, until this phone comes back to the app.
  const changed = page.getByRole('button', { name: new RegExp(`^${title} by the sea, 4pm`) })
  await expect(changed).toBeHidden()
  await page.clock.fastForward(20_000)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(changed).toBeVisible()
  await expect(page.getByLabel('Add or cancel an event')).toHaveValue('half a line')
})

test('calendar: two phones on one event: nothing typed is dropped, and no edit is written over unseen', async ({
  page,
  browser,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await signIn(page)
  const title = `quiz ${newTag()}`
  await page.getByLabel('Add or cancel an event').fill(`${title} tomorrow 5pm`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Add', exact: true }).click()])

  const otherPhone = await browser.newContext()
  const other = await otherPhone.newPage()
  await signIn(other)
  const openForm = async (phone: Page) => {
    await phone.getByRole('button', { name: new RegExp(`^${title}, 5pm`) }).click()
    await phone.getByRole('button', { name: 'Edit', exact: true }).click()
  }
  await openForm(other)
  await openForm(page)
  await other.getByLabel('Location').fill('the pub')
  await Promise.all([saved(other), other.getByRole('button', { name: 'Save' }).click()])

  // Closing over something typed asks first.
  await page.getByLabel('Title').fill(`${title} night`)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page.getByLabel('Title')).toHaveValue(`${title} night`)

  // The save is refused, and shows theirs beside this one.
  await page.getByRole('button', { name: 'Save' }).click()
  const clash = page.getByRole('group', { name: 'This changed since you opened it' })
  await expect(clash).toContainText('Theirs: the pub')
  await expect(clash).toContainText(`Yours: ${title} night`)
  await page.getByLabel('Location').fill('the pub')
  await Promise.all([saved(page), clash.getByRole('button', { name: 'Keep mine' }).click()])
  const sheet = opened(page, `${title} night`)
  await expect(sheet).toContainText('the pub')

  // Deleted on the other phone while it is being edited here.
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Notes').fill('bring pens')
  await Promise.all([
    saved(other),
    other.getByRole('button', { name: 'Delete', exact: true }).click(),
  ])
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: 'Add it again' }).click()
  await expect(sheet).toContainText('bring pens')
  await page.reload()
  await expect(page.getByRole('button', { name: new RegExp(`^${title} night, 5pm`) })).toBeVisible()
  await otherPhone.close()
})

test('calendar: a laptop shows List and Month across the width', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  test.skip(!isLaptop(page), 'the phone has no laptop screens')
  await signIn(page)
  const title = `kayaking ${newTag()}`
  const day = quietDay()
  await page.getByLabel('Add or cancel an event').fill(`${title} ${day.typed} 9am`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Add', exact: true }).click()])

  await page
    .getByRole('navigation', { name: 'Calendar views' })
    .getByRole('link', { name: 'Month' })
    .click()
  await expect(page).toHaveURL(/\/calendar\/month$/)
  await page.goto(`/calendar/month?day=${day.key}`)
  await page
    .getByRole('button', { name: new RegExp(`^${title}, 9am`) })
    .first()
    .click()
  await expect(opened(page, title)).toContainText(`${day.typed}, 9am`)
  await page.keyboard.press('Escape')
  await expect(opened(page, title)).toBeHidden()
})

test('calendar: the phone view is kept on a laptop for whoever picks it', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  test.skip(!isLaptop(page), 'the phone has no laptop screens')
  await signIn(page)

  // A choice of this person's own, there again on the next visit. The page is there before its
  // buttons answer, and a radio ticked too early is not saved, so it is tried again.
  const jumpToADay = page.getByRole('region', { name: 'Jump to a day' })
  const choose = (name: RegExp, seen: () => Promise<void>) =>
    expect(async () => {
      await page.goto('/calendar/settings', { waitUntil: 'networkidle' })
      await page.getByRole('radio', { name }).check()
      await page.waitForLoadState('networkidle')
      await page.goto('/calendar')
      await expect(page.getByRole('heading', { name: "deash's cal!" })).toBeVisible()
      await seen()
    }).toPass()
  await choose(/^Phone view/, () => expect(jumpToADay).toHaveCount(0, { timeout: 3_000 }))
  await choose(/^Wide/, () => expect(jumpToADay).toBeVisible({ timeout: 3_000 }))
})

test('calendar: add with the form, from a day in Month or an empty spot in Week', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await signIn(page)
  const title = `sketching ${newTag()}`
  const views = page.getByRole('navigation', { name: 'Calendar views' })

  if (isLaptop(page)) {
    await views.getByRole('link', { name: 'Week' }).click()
    await page.getByRole('button', { name: 'Next week' }).click()
    await expect(page).toHaveURL(/\/calendar\/week\?week=/)
    // The first day of next week, at half past three in the morning: 44 px an hour from midnight.
    await page
      .locator('[data-day]')
      .first()
      .click({ position: { x: 30, y: 3.6 * 44 } })
    await expect(opened(page, 'New event').getByLabel('Starts at')).toHaveValue('03:30')
  } else {
    await views.getByRole('link', { name: 'Month' }).click()
    await page.getByRole('button', { name: 'Add on this day' }).click()
  }
  await opened(page, 'New event').getByLabel('Title').fill(title)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Save' }).click()])
  await expect(opened(page, 'New event')).toBeHidden()

  await page.reload()
  await expect(page.getByRole('button', { name: new RegExp(title) }).first()).toBeVisible()
})

test('calendar: hide a badge, and see what is on at the same time as a new plan', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  await signIn(page)
  // A day of its own for each run, far from what the other tests add.
  const day = isLaptop(page) ? 'mar 3' : 'mar 10'
  const title = `rehearsal ${newTag()}`
  const quickAdd = page.getByLabel('Add or cancel an event')
  await quickAdd.fill(`${title} ${day} 2pm`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Add', exact: true }).click()])
  const row = page.getByRole('button', { name: new RegExp(`^${title}, 2pm`) })
  await expect(row).toBeVisible()

  await quickAdd.fill(`haircut ${day} 2:30pm`)
  await expect(page.getByText(`You have ${title} at 2pm`)).toBeVisible()
  await quickAdd.fill('')

  await page.getByRole('button', { name: 'deon', exact: true }).click()
  await expect(row).toBeHidden()
  await page.getByRole('button', { name: 'Show all' }).click()
  await expect(row).toBeVisible()
})

test('calendar: drag a plan to another day in Week, undo it, and move one day of a repeat', async ({
  page,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  test.skip(!isLaptop(page), 'dragging needs a mouse')
  await signIn(page)
  const title = `sailing ${newTag()}`
  const day = quietDay()
  await page.getByLabel('Add or cancel an event').fill(`${title} ${day.typed} 11am to 12pm`)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Add', exact: true }).click()])
  await page.goto(`/calendar/week?week=${day.key}`, { waitUntil: 'networkidle' })

  const days = page.locator('[data-day]')
  /** Carries the plan one column to the right and an hour down. */
  const drag = async (from: number) => {
    const plan = days.nth(from).getByRole('button', { name: new RegExp(title) })
    const [box, column] = [await plan.boundingBox(), await days.nth(from + 1).boundingBox()]
    if (!box || !column) throw new Error('The week is not laid out')
    await page.mouse.move(box.x + 20, box.y + 10)
    await page.mouse.down()
    await page.mouse.move(column.x + 20, box.y + 54, { steps: 5 })
    await expect(page.getByRole('status', { name: 'Moving' })).toContainText('12pm–1pm')
    await page.mouse.up()
  }
  const first = await days.evaluateAll(
    (columns, name) => columns.findIndex((column) => column.textContent.includes(name)),
    title,
  )
  const planOn = (column: number, time: string) =>
    days.nth(column).getByRole('button', { name: new RegExp(`^${title}, ${time}`) })

  await Promise.all([saved(page), drag(first)])
  await expect(planOn(first + 1, '12pm–1pm')).toBeVisible()
  await Promise.all([saved(page), page.getByRole('button', { name: 'Undo' }).click()])
  await expect(planOn(first, '11am–12pm')).toBeVisible()

  // Every week from now on: moving it asks which ones.
  await planOn(first, '11am–12pm').click()
  await opened(page, title).getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Repeats', { exact: true }).selectOption('weekly')
  await Promise.all([saved(page), page.getByRole('button', { name: 'Save' }).click()])
  await drag(first)
  await Promise.all([saved(page), page.getByRole('button', { name: 'Just this one' }).click()])

  // Kept, not just shown; the week after is where it was.
  await page.reload()
  await expect(planOn(first + 1, '12pm–1pm')).toBeVisible()
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(planOn(first, '11am–12pm')).toBeVisible()
})
