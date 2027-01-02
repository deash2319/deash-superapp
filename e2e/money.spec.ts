import { expect, test, type Locator } from '@playwright/test'
import { signIn } from './looks'

/** The mobile and desktop runs share the fake database, so each adds entries of its own. */
const newTag = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join('')

test('money: split a bill by percentage', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await signIn(page, 'one@test.local', '/money/record')

  await page.getByRole('button', { name: 'Add a bill' }).click()
  const expense = page.getByRole('dialog', { name: 'Add a bill' })
  await expense.getByLabel('What was it').fill(`Mortgage ${tag}`)
  await expense.getByLabel('Amount (SGD)').fill('2000')
  const slider = expense.getByRole('slider', { name: 'Split' })
  await expect(slider).toHaveAttribute('aria-valuetext', 'You 50%, Ash 50%')
  await slider.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', 'You 65%, Ash 35%')
  await expect(expense.getByTestId('split-bar')).toContainText('$700.00')
  await expense.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(expense).toBeHidden()
  const mortgage = page.getByRole('button', { name: new RegExp(`^Mortgage ${tag}`) })
  await expect(mortgage).toContainText('$2,000.00 You paid · Needs sorting Ash owes $700.00')

  // The split shows once it is saved, behind the scenes. A fresh load finds it once, as it was.
  await page.reload()
  await expect(mortgage).toHaveCount(1)
  await mortgage.click()
  const edit = page.getByRole('dialog', { name: 'Edit bill' })
  const editSlider = edit.getByRole('slider', { name: 'Split' })
  await expect(editSlider).toHaveAttribute('aria-valuetext', 'You 65%, Ash 35%')
  await edit.getByRole('button', { name: 'Ash', exact: true }).click()
  await editSlider.press('End')
  await expect(edit.getByTestId('split-bar')).toContainText('You owe')
  await expect(edit.getByTestId('split-bar')).toContainText('$2,000.00')
  await edit.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(mortgage).toContainText('$2,000.00 Ash paid · Needs sorting you owe $2,000.00')
})

test('money: friends owe you and you owe them, until a payment settles it', async ({
  page,
  context,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  const mei = `Mei ${tag}`
  const jun = `Jun ${tag}`
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await signIn(page, 'one@test.local', '/money/record/friends')

  const addBill = async (what: string, amount: string, fill: (form: Locator) => Promise<void>) => {
    await page.getByRole('button', { name: 'Add a friends’ bill' }).click()
    const form = page.getByRole('dialog', { name: 'Add a friends’ bill' })
    await form.getByLabel('What was it').fill(what)
    await form.getByLabel('Amount (SGD)').fill(amount)
    await fill(form)
    await form.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(form).toBeHidden()
  }
  // Two new friends, typed on their first bill. The odd cent is yours.
  await addBill(`Hotpot ${tag}`, '90.01', async (form) => {
    for (const name of [mei, jun]) {
      await form.getByRole('button', { name: 'New', exact: true }).click()
      await form.getByLabel('Friend’s name').fill(name)
      await form.getByRole('button', { name: 'Add', exact: true }).click()
    }
    await expect(form.getByRole('status')).toContainText(`${mei} owes you+$30.00`)
  })
  // Then Mei pays for the three of you: only your share is kept.
  await addBill(`Brunch ${tag}`, '60', async (form) => {
    const isIn = form.getByRole('group', { name: 'Who’s in' })
    await isIn.getByRole('button', { name: mei }).click()
    await isIn.getByRole('button', { name: jun }).click()
    await form.getByRole('group', { name: 'Who paid' }).getByRole('button', { name: mei }).click()
    await expect(form.getByRole('status')).toContainText(`You owe ${mei}−$20.00`)
    await expect(form.getByRole('status')).toContainText(`${jun} pays ${mei} directly`)
  })

  await page.reload()
  await expect(page.getByRole('link', { name: jun })).toContainText('+$30.00')
  await expect(page.getByRole('link', { name: mei })).toContainText('+$10.00')
  await page.getByRole('link', { name: mei }).click()
  await expect(page.getByRole('heading', { level: 1, name: mei })).toBeVisible()

  await page.getByRole('button', { name: 'Reminder' }).click()
  const reminder = page.getByRole('dialog', { name: `Reminder for ${mei}` })
  await expect(reminder.getByLabel('Message')).toHaveValue(/Total: \$10\.00/)
  await reminder.getByRole('button', { name: 'Copy' }).click()
  await expect(reminder).toBeHidden()

  await page.getByRole('button', { name: 'Mark as paid' }).click()
  const payment = page.getByRole('dialog', { name: `${mei} paid you` })
  await expect(payment.getByLabel('Amount')).toHaveValue('10.00')
  await payment.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByText('All settled', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Paid with you' })).toContainText('2 bills')

  await page.getByText(`${mei} paid you`).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Undo the payment of $10.00' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`^Brunch ${tag}`) })).toBeVisible()

  await page.goto('/money/record/friends/groups')
  await page.getByRole('button', { name: 'New group' }).click()
  const group = page.getByRole('dialog', { name: 'New group' })
  await group.getByLabel('Name').fill(`Crew ${tag}`)
  await group.getByRole('checkbox', { name: mei }).check()
  await group.getByRole('checkbox', { name: jun }).check()
  await group.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: new RegExp(`Crew ${tag}`) })).toContainText(
    '2 people',
  )
})

test('money: a bill added offline waits on the phone and is saved once, back online', async ({
  page,
  context,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await signIn(page, 'one@test.local', '/money/record')
  await page.getByRole('button', { name: 'Add a bill' }).click()
  const expense = page.getByRole('dialog', { name: 'Add a bill' })
  await expense.getByLabel('What was it').fill(`Noodles ${tag}`)
  await expense.getByLabel('Amount (SGD)').fill('12.50')
  await context.setOffline(true)
  await expense.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(expense).toBeHidden()
  const noodles = page.getByRole('button', { name: new RegExp(`^Noodles ${tag}`) })
  await expect(noodles).toContainText('Waiting for signal')

  await context.setOffline(false)
  await expect(noodles).toContainText('You paid', { timeout: 20_000 })
  await page.reload()
  await expect(noodles).toHaveCount(1)
  await expect(noodles).toContainText('Ash owes $6.25')
})

test('money: a bill typed after signing out is saved after signing in again', async ({
  page,
  context,
}) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await signIn(page, 'one@test.local', '/money/record')
  await page.getByRole('button', { name: 'Add a bill' }).click()
  const expense = page.getByRole('dialog', { name: 'Add a bill' })
  await expense.getByLabel('What was it').fill(`Kaya toast ${tag}`)
  await expense.getByLabel('Amount (SGD)').fill('8')
  await context.clearCookies()
  await expense.getByRole('button', { name: 'Save', exact: true }).click()
  const toast = page.getByRole('button', { name: new RegExp(`^Kaya toast ${tag}`) })
  await expect(toast).toContainText('Open Money again to save')

  await signIn(page, 'one@test.local', '/money/record')
  await expect(toast).toContainText('You paid')
  await expect(toast).toHaveCount(1)
})

test('money: a small category counts toward its big one, in every view', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await signIn(page, 'one@test.local', '/money/settings')
  const us = page.getByRole('region', { name: 'Us' })
  await us.getByRole('button', { name: 'Add a small category in Food' }).click()
  const added = page.getByRole('dialog', { name: 'New category' })
  await added.getByLabel('Name').fill(`Hotpot ${tag}`)
  await added.getByRole('button', { name: 'Choose an icon' }).click()
  await added.getByRole('button', { name: '🍲' }).click()
  await added.getByRole('button', { name: 'Save category' }).click()
  await expect(us.getByRole('button', { name: `Hotpot ${tag}` })).toBeVisible()

  await page.goto('/money/record')
  await page.getByRole('button', { name: 'Add a bill' }).click()
  const form = page.getByRole('dialog', { name: 'Add a bill' })
  await form.getByLabel('What was it').fill(`Supper ${tag}`)
  await form.getByLabel('Amount (SGD)').fill('60')
  await form.getByRole('button', { name: /^Category/ }).click()
  await form.getByRole('button', { name: `Hotpot ${tag}` }).click()
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  const supper = page.getByRole('button', { name: new RegExp(`^Supper ${tag}`) })
  await expect(supper).toContainText('🍲')
  await expect(supper).toContainText('You paid · 50/50')

  await page.getByRole('button', { name: 'By category' }).click()
  const food = page.getByRole('heading', { level: 3, name: /^Food/ })
  await expect(food.locator('..')).toContainText(`Supper ${tag}`)
  await page.getByRole('button', { name: 'In bubbles' }).click()
  await page.reload()
  const bubbles = page.getByRole('list', { name: 'Spent in each category' })
  await expect(bubbles).toContainText(`Hotpot ${tag}`)

  // Deleting it moves the bill to Food, where it can still be opened.
  await page.goto('/money/settings')
  await us.getByRole('button', { name: `Hotpot ${tag}` }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete category' }).click()
  await expect(us.getByRole('button', { name: `Hotpot ${tag}` })).toHaveCount(0)
  await page.goto('/money/record')
  await supper.click()
  const edit = page.getByRole('dialog', { name: 'Edit bill' })
  await expect(edit.getByRole('button', { name: /^Category/ })).toContainText('Food')
})

test('money: a bill without a category is sorted while you watch', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await signIn(page, 'one@test.local', '/money/record')
  await page.getByRole('button', { name: 'Add a bill' }).click()
  const form = page.getByRole('dialog', { name: 'Add a bill' })
  await form.getByLabel('What was it').fill(`Ippudo ${tag}`)
  await form.getByLabel('Amount (SGD)').fill('42')
  await expect(form.getByRole('button', { name: /^Category/ })).toContainText('Sorted for you')
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  const bill = page.getByRole('button', { name: new RegExp(`^Ippudo ${tag}`) })
  await expect(bill).toContainText('Needs sorting')
  // Nothing is touched meanwhile: the category and its icon come by themselves.
  await expect(bill).toContainText('🍜', { timeout: 15_000 })
  await expect(bill).toContainText('You paid · 50/50')

  await bill.click()
  const edit = page.getByRole('dialog', { name: 'Edit bill' })
  const category = edit.getByRole('button', { name: /^Category/ })
  await expect(category).toContainText('Ramen')
  await category.click()
  await expect(edit.getByText('Sorted for you as Ramen. Pick another')).toBeVisible()
  await edit.getByRole('button', { name: 'Cafe' }).click()
  await edit.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(bill).toContainText('☕')
})

test('money: a bill in yen is an estimate until the card amount is typed', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await signIn(page, 'one@test.local', '/money/record')
  await page.getByRole('button', { name: 'Add a bill' }).click()
  const form = page.getByRole('dialog', { name: 'Add a bill' })
  await form.getByLabel('What was it').fill(`Shibuya ${tag}`)
  await form.getByLabel('Currency').selectOption('JPY')
  await form.getByLabel('Amount (JPY)').fill('3,200')
  await expect(form.getByText('About S$25.60 (estimate)')).toBeVisible()
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  const bill = page.getByRole('button', { name: new RegExp(`^Shibuya ${tag}`) })
  await expect(bill).toContainText('JPY 3,200, estimate')
  await expect(bill).toContainText('$25.60')

  await bill.click()
  const edit = page.getByRole('dialog', { name: 'Edit bill' })
  await edit.getByRole('button', { name: 'Use card amount' }).click()
  await edit.getByLabel('What the card charged (SGD)').fill('26.12')
  await edit.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(bill).toContainText('$26.12')
  await expect(bill).toContainText('Ash owes $13.06')
  await expect(bill).not.toContainText('estimate')
  // The next bill offers yen first, and still starts in SGD.
  await page.reload()
  await page.getByRole('button', { name: 'Add a bill' }).click()
  await expect(form.getByLabel('Currency')).toHaveValue('SGD')
  await expect(form.getByLabel('Currency').getByRole('option').first()).toHaveText('JPY ¥')
})

test('money: a receipt goes to Us and to friends, and changes on both', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  const mei = `Mei ${tag}`
  // The old address still works.
  await signIn(page, 'one@test.local', '/money/split')
  await expect(page).toHaveURL(/\/money\/scan$/)
  await page.getByRole('button', { name: 'Type items' }).click()
  await page.getByLabel('Where').fill(`Steamboat ${tag}`)
  await page.getByRole('button', { name: 'Friend', exact: true }).click()
  await page.getByLabel('Friend’s name').fill(mei)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByLabel('Item 1', { exact: true }).fill('Steamboat set')
  await page.getByLabel('Item 1 price').fill('48')
  await page.getByRole('button', { name: 'Add item' }).click()
  await page.getByLabel('Item 2', { exact: true }).fill('Beer')
  await page.getByLabel('Item 2 price').fill('12')
  await page.getByRole('button', { name: 'Next: who had what' }).click()

  const beer = page.getByRole('group', { name: 'Who had Beer' })
  await beer.getByRole('button', { name: 'You' }).click()
  await beer.getByRole('button', { name: 'Ash' }).click()
  // 48 in three and 12 for Mei, with 10% service and then 9% GST.
  const had = page.getByRole('region', { name: 'What each person had' })
  await expect(had.getByRole('listitem').filter({ hasText: mei })).toContainText('$33.57')
  await expect(had).toContainText('Total $71.94')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: `Steamboat ${tag} saved` })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Friends/ })).toContainText('$33.57')
  await page.getByRole('link', { name: /^Us/ }).click()

  const row = page.getByRole('button', { name: new RegExp(`^Steamboat ${tag}`) })
  await expect(row).toContainText('$38.37')
  await expect(row).toContainText('Ash owes $19.18')
  await row.click()
  await page.getByRole('link', { name: /Change the receipt/ }).click()
  await page.getByLabel('Item 2 price').fill('24')
  await page.getByRole('button', { name: 'Next: who had what' }).click()
  await expect(had.getByRole('listitem').filter({ hasText: mei })).toContainText('$47.96')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(/\/money\/record$/)
  // The sheet that led to the receipt does not wait there with what the bill was before.
  await expect(row).toBeVisible()
  await expect.soft(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/money/record/friends')
  await expect(page.getByRole('link', { name: mei })).toContainText('+$47.96')

  // Opened from the friend's side it is the same receipt, and deleting it empties both.
  await page.getByRole('link', { name: mei }).click()
  await page.getByRole('button', { name: new RegExp(`^Steamboat ${tag}`) }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete receipt' }).click()
  await expect(page).toHaveURL(/\/money\/record$/)
  await expect(row).toHaveCount(0)
})

test('money: settle up after checking every split, and undo it', async ({ page }, testInfo) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await signIn(page, `settle-${testInfo.project.name}@test.local`, '/money/record')
  const addBill = async (what: string, amount: string, payer: string, stop: string) => {
    await page.getByRole('button', { name: 'Add a bill' }).click()
    const form = page.getByRole('dialog', { name: 'Add a bill' })
    await form.getByLabel('What was it').fill(what)
    await form.getByLabel('Amount (SGD)').fill(amount)
    await form.getByRole('button', { name: payer, exact: true }).click()
    await form.getByRole('button', { name: stop }).click()
    await form.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(form).toBeHidden()
    // Saved, and not only drawn.
    await expect(page.getByRole('button', { name: new RegExp(`^${what}`) })).toContainText('paid ·')
  }
  await addBill(`Ramen ${tag}`, '42', 'You', '50/50')
  await addBill(`Power ${tag}`, '120', 'Ash', '65/35')

  await page.getByRole('link', { name: 'Settle' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Settle with Ash' })).toBeVisible()
  await expect(page.getByRole('region', { name: '50/50' })).toContainText(`Ramen ${tag}`)
  await expect(page.getByRole('region', { name: 'You 65 / Ash 35' })).toContainText(
    'you owe $78.00',
  )
  await page.getByRole('button', { name: /^Settle up/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Settle up' })
  await expect(sheet).toContainText('You pay Ash')
  await sheet.getByRole('button', { name: 'Mark as settled' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'You and Ash are Even' })).toBeVisible()
  const ramen = page
    .getByRole('region', { name: 'Shared bills' })
    .getByRole('button', { name: new RegExp(`^Ramen ${tag}`) })
  await expect.soft(ramen).toContainText('Settled')
  await expect.soft(ramen).not.toContainText('owes')

  const paid = page.getByRole('region', { name: 'Paid back' })
  await paid.getByText('You paid Ash').first().click()
  await expect(paid.getByRole('button', { name: new RegExp(`^Power ${tag}`) })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await paid
    .getByRole('button', { name: /^Undo the payment/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { level: 1, name: /^You owe Ash/ })).toBeVisible()
  await expect(ramen).toContainText('Ash owes $21.00')
  // Going back to it starts with the bills again, not with the question.
  await page.getByRole('link', { name: 'Settle' }).click()
  await expect(page.getByRole('region', { name: '50/50' })).toContainText(`Ramen ${tag}`)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
