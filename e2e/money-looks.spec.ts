import { expect, test } from '@playwright/test'
import {
  expectInReach,
  expectNothingUnder,
  expectNothingUnderInSheet,
  expectThumbSized,
  expectWhole,
  inEveryLook,
  signIn,
} from './looks'

test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')

// One person's look covers every screen and size, so one run visits them all.
test('money: fits every width in every look', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'sets its own sizes')
  test.slow()
  await signIn(page, 'looks@test.local', '/money/record')
  await expect(page.getByRole('button', { name: 'Add a bill' })).toBeVisible()

  await inEveryLook(page, async (snap) => {
    await page.goto('/money/record')
    await page.getByRole('button', { name: 'Add a bill' }).click()
    const form = page.getByRole('dialog', { name: 'Add a bill' })
    await expectInReach(form.getByRole('button', { name: 'Save', exact: true }))
    await expectNothingUnderInSheet(form)
    await expect.soft(form.getByLabel('Currency')).toHaveCSS('appearance', 'none')
    await form.getByLabel('What was it').fill('Supper with a rather long name')
    await form.getByLabel('Amount (SGD)').fill('123456.78')
    await form.getByRole('button', { name: '35/65' }).click()
    await expectThumbSized(form.getByRole('slider', { name: 'Split' }))
    await snap('record-add')
    await form.getByLabel('Currency').selectOption('JPY')
    // Yen has no smaller unit, so what was typed in dollars and cents can't stay.
    await form.getByLabel('Amount (JPY)').fill('15,432,098')
    await expect(form.getByText(/^About S/)).toBeVisible()
    await form.getByRole('button', { name: 'Use card amount' }).click()
    await snap('record-add-overseas')

    await page.goto('/money/settings')
    await expect(page.getByRole('button', { name: 'Add a small category in Food' })).toBeVisible()
    await snap('settings')

    await page.goto('/money/settings/splits')
    await expect(page.getByRole('list', { name: 'Splits' })).toBeVisible()
    await snap('settings-splits')

    await page.goto('/money/settings/colours')
    await expect(page.getByRole('heading', { name: 'Colours', exact: true })).toBeVisible()
    await snap('settings-colours')
    await page.getByRole('button', { name: /^Record/ }).click()
    await page.getByText('Rust', { exact: true }).click()
    await expect(page.getByRole('radio', { name: 'Rust' })).toBeChecked()
    await expect(page.getByRole('button', { name: 'Use Rust' })).toBeVisible()
    await snap('settings-colours-pick')
  })
})

test('money: friends fit every width in every look', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'sets its own sizes')
  test.slow()
  await signIn(page, 'looks@test.local', '/money/record/friends')
  // Another name each time it is tried, as a second friend of the same name asks first.
  const name = `Anastasia Wilhelmina the ${['Third', 'Fourth', 'Fifth'][testInfo.retry]}`
  await page.getByRole('button', { name: 'Add a friends’ bill' }).click()
  const form = page.getByRole('dialog', { name: 'Add a friends’ bill' })
  await form.getByLabel('What was it').fill('Supper with a rather long name')
  await form.getByLabel('Amount (SGD)').fill('123456.78')
  await form.getByRole('button', { name: 'New', exact: true }).click()
  await form.getByLabel('Friend’s name').fill(name)
  await form.getByRole('button', { name: 'Add', exact: true }).click()
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(form).toBeHidden()

  await inEveryLook(page, async (snap) => {
    await page.goto('/money/record/friends')
    const friend = page.getByRole('link', { name })
    await expect(friend).toBeVisible()
    await snap('friends')
    await page.getByRole('button', { name: 'Add a friends’ bill' }).click()
    await expectInReach(form.getByRole('button', { name: 'Save', exact: true }))
    await expectNothingUnderInSheet(form)
    await form.getByLabel('Amount (SGD)').fill('98765.43')
    await form.getByRole('group', { name: 'Who’s in' }).getByRole('button', { name }).click()
    await form.getByRole('button', { name: 'Enter exact amounts' }).click()
    await snap('friends-add')
    await page.keyboard.press('Escape')

    await friend.click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await snap('friend')
    await page.getByRole('button', { name: 'Reminder' }).click()
    await snap('friend-reminder')

    await page.goto('/money/record/friends/groups')
    await page.getByRole('button', { name: 'New group' }).click()
    await page.getByRole('button', { name: /^Icon/ }).click()
    await snap('friends-group')
  })
})

test('money: Record, Settle and Scan fit every width in every look', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'sets its own sizes')
  test.slow()
  await signIn(page, 'looks@test.local', '/money/record')
  // Made through the forms, so the pictures have bills of every kind.
  for (const [what, amount, stop, category] of [
    ['Flights with a rather long name', '123456.78', '35/65', 'Flights'],
    ['Ramen', '42', '50/50', 'Ramen'],
    ['Taxi', '18.40', '50/50', 'Taxi and Grab'],
    ['Transfer', '16', '100/0', 'Sorted for you'],
  ] as const) {
    await page.getByRole('button', { name: 'Add a bill' }).click()
    const form = page.getByRole('dialog', { name: 'Add a bill' })
    await form.getByLabel('What was it').fill(what)
    await form.getByLabel('Amount (SGD)').fill(amount)
    await form.getByRole('button', { name: /^Category/ }).click()
    await form.getByRole('button', { name: category, exact: true }).click()
    await form.getByRole('button', { name: stop }).click()
    await form.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(form).toBeHidden()
    await expect(page.getByRole('button', { name: new RegExp(`^${what}`) }).first()).toContainText(
      'paid ·',
    )
  }

  await inEveryLook(page, async (snap) => {
    await page.goto('/money/record')
    await expect(page.getByRole('link', { name: 'Settle' })).toBeVisible()
    await page.getByRole('button', { name: 'By category' }).click()
    await snap('record-by-category')
    await page.getByRole('button', { name: 'In bubbles' }).click()
    await snap('record-in-bubbles')
    await page.getByRole('button', { name: 'By day' }).click()
    await expectWhole(page.getByText('Flights with a rather long name'))
    await expectNothingUnder(page.getByRole('button', { name: 'Add a bill' }))
    await snap('record')
    await page
      .getByRole('button', { name: /^Ramen/ })
      .first()
      .click()
    await page.getByRole('button', { name: /^Category/ }).click()
    await snap('record-category')
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: 'Settle' }).click()
    await expect(page.getByRole('region', { name: '50/50' })).toBeVisible()
    await expectWhole(page.getByText('Flights with a rather long name'))
    await expectNothingUnder(page.getByRole('button', { name: /^Settle up/ }))
    await snap('settle')
    await page.getByRole('button', { name: /^Settle up/ }).click()
    await expect(page.getByRole('dialog', { name: 'Settle up' })).toBeVisible()
    await snap('settle-confirm')
    await page.keyboard.press('Escape')

    await page.goto('/money/scan')
    await expect(page.getByText('The camera can’t open in this page.')).toBeVisible()
    const choose = page.getByRole('button', { name: 'Choose a photo' })
    const lines = await choose.evaluate((button) => {
      const range = document.createRange()
      range.selectNodeContents(button.lastChild as Node)
      return range.getClientRects().length
    })
    expect.soft(lines).toBe(1)
    await snap('scan')
    await page.getByRole('button', { name: 'Type items' }).click()
    await page.getByLabel('Where').fill('Steamboat House with a rather long name')
    await page.getByRole('button', { name: 'Friend', exact: true }).click()
    await page.getByLabel('Friend’s name').fill('Jun')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page.getByLabel('Item 1', { exact: true }).fill('Steamboat set for four people')
    await page.getByLabel('Item 1 price').fill('98765.43')
    await snap('scan-check')
    await page.getByRole('button', { name: 'Next: who had what' }).click()
    await expect(page.getByRole('group', { name: /^Who had/ })).toBeVisible()
    await snap('scan-tags')
  })
})

test('money: your own colours are there from the first paint', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'sets its own sizes')
  test.slow()
  await signIn(page, 'looks@test.local', '/money/settings/colours')
  await page.getByRole('button', { name: /^Sunset/ }).click()
  await expect(page.getByRole('button', { name: /^Sunset/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.waitForLoadState('networkidle')
  const html = await (await page.request.get('/money/record')).text()
  expect(html).toContain('data-money-colour="berry"')

  await inEveryLook(page, async (snap) => {
    await page.goto('/money/record')
    await expect(page.getByRole('button', { name: 'Add a bill' })).toBeVisible()
    await snap('record-in-berry')
  })
  await page.goto('/money/settings/colours')
  await page.getByRole('button', { name: /^As it was/ }).click()
  await page.waitForLoadState('networkidle')
})
