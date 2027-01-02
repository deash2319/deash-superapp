import { expect, test } from '@playwright/test'
import { signIn } from './looks'

/** The mobile and desktop runs share the fake database, so each adds entries of its own. */
const newTag = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join('')

test('money: split a bill by percentage, then collect from a friend', async ({ page }) => {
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

  await page
    .getByRole('navigation', { name: 'Us', exact: true })
    .getByRole('link', { name: 'Friends' })
    .click()
  await expect(page).toHaveURL(/\/money\/us\/friends$/)
  await page.getByRole('button', { name: 'Add money to collect' }).click()
  const collect = page.getByRole('dialog', { name: 'Add money to collect' })
  await collect.getByLabel('What was it').fill(`Hotpot ${tag}`)
  await collect.getByLabel('Amount to collect').fill('60.01')
  await collect.getByLabel('Name').fill('Robin')
  await collect.getByRole('button', { name: 'Add person' }).click()
  await collect.getByRole('group', { name: 'Person 2' }).getByLabel('Name').fill('Sam')
  await collect.getByRole('button', { name: 'Save', exact: true }).click()
  const hotpot = page.getByRole('region', { name: `Hotpot ${tag}` })
  await expect(hotpot.getByText('$60.01 still to come')).toBeVisible()

  await hotpot.getByRole('button', { name: /^Robin/ }).click()
  const robin = page.getByRole('dialog', { name: 'Robin' })
  await robin.getByLabel('Paid so far, in total').fill('10')
  await robin.getByRole('button', { name: 'Save amount' }).click()
  await expect(hotpot.getByRole('button', { name: /^Robin/ })).toContainText('$20.01 left')

  await page.reload()
  await hotpot.getByRole('button', { name: /^Robin/ }).click()
  await robin.getByRole('button', { name: 'Paid all $30.01' }).click()
  await expect(hotpot.getByText('$30.00 still to come')).toHaveCount(1)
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
