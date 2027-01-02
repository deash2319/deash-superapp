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
  await signIn(page, 'one@test.local', '/money/us')

  await page.getByRole('button', { name: 'Add shared expense' }).click()
  const expense = page.getByRole('dialog', { name: 'Add shared expense' })
  await expense.getByLabel('What was it').fill(`Mortgage ${tag}`)
  await expense.getByLabel('Amount', { exact: true }).fill('2000')
  const slider = expense.getByRole('slider', { name: 'Split' })
  await expect(slider).toHaveAttribute('aria-valuetext', 'You 50%, Ash 50%')
  await slider.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', 'You 65%, Ash 35%')
  await expect(expense.getByTestId('split-bar')).toContainText('$700.00')
  await expense.getByRole('button', { name: 'Save to Us' }).click()
  await expect(expense).toBeHidden()
  const mortgage = page.getByRole('button', { name: new RegExp(`^Mortgage ${tag}`) })
  await expect(mortgage).toContainText('Ash owes $700.00 (35%)')

  // The split shows once it is saved, behind the scenes. A fresh load finds it once, as it was.
  await page.reload()
  await expect(mortgage).toHaveCount(1)
  await mortgage.click()
  const edit = page.getByRole('dialog', { name: 'Edit shared expense' })
  const editSlider = edit.getByRole('slider', { name: 'Split' })
  await expect(editSlider).toHaveAttribute('aria-valuetext', 'You 65%, Ash 35%')
  await edit.getByLabel('Paid by').selectOption('Ash')
  await editSlider.press('End')
  await expect(edit.getByTestId('split-bar')).toContainText('You owe')
  await expect(edit.getByTestId('split-bar')).toContainText('$2,000.00')
  await edit.getByRole('button', { name: 'Save to Us' }).click()
  await expect(mortgage).toContainText('Ash paid, you owe $2,000.00')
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
  await signIn(page, 'one@test.local', '/money/us/friends')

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

  await page.goto('/money/us/friends/groups')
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
  await signIn(page, 'one@test.local', '/money/us')
  await page.getByRole('button', { name: 'Add shared expense' }).click()
  const expense = page.getByRole('dialog', { name: 'Add shared expense' })
  await expense.getByLabel('What was it').fill(`Noodles ${tag}`)
  await expense.getByLabel('Amount', { exact: true }).fill('12.50')
  await context.setOffline(true)
  await expense.getByRole('button', { name: 'Save to Us' }).click()
  await expect(expense).toBeHidden()
  const noodles = page.getByRole('button', { name: new RegExp(`^Noodles ${tag}`) })
  await expect(noodles).toContainText('Waiting for signal')

  await context.setOffline(false)
  await expect(noodles).toContainText('Ash owes $6.25', { timeout: 20_000 })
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
  await signIn(page, 'one@test.local', '/money/us')
  await page.getByRole('button', { name: 'Add shared expense' }).click()
  const expense = page.getByRole('dialog', { name: 'Add shared expense' })
  await expense.getByLabel('What was it').fill(`Kaya toast ${tag}`)
  await expense.getByLabel('Amount', { exact: true }).fill('8')
  await context.clearCookies()
  await expense.getByRole('button', { name: 'Save to Us' }).click()
  const toast = page.getByRole('button', { name: new RegExp(`^Kaya toast ${tag}`) })
  await expect(toast).toContainText('Open Money again to save')

  await signIn(page, 'one@test.local', '/money/us')
  await expect(toast).toContainText('Ash owes $4.00')
  await expect(toast).toHaveCount(1)
})
