import { expect, test } from '@playwright/test'

/** The mobile and desktop runs share the fake database, so each adds entries of its own. */
const newTag = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    String.fromCharCode(97 + (n % 26)),
  ).join('')

test('money: split a bill by percentage, then collect from a friend', async ({ page }) => {
  test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')
  const tag = newTag()
  await page.goto('/money/us')
  await page.getByLabel('Email').fill('one@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await page.getByRole('button', { name: 'Add shared expense' }).click()
  const expense = page.getByRole('dialog', { name: 'Add shared expense' })
  await expense.getByLabel('What was it').fill(`Mortgage ${tag}`)
  await expense.getByLabel('Amount', { exact: true }).fill('2000')
  await expense.getByLabel('You cover (%)').fill('65')
  await expect(expense.getByLabel('Ash covers (%)')).toHaveValue('35')
  await expect(expense.getByRole('status')).toHaveText('Ash owes you $700.00 of $2,000.00.')
  await expense.getByRole('button', { name: 'Save to Us' }).click()
  await expect(expense).toBeHidden()
  const mortgage = page.getByRole('button', { name: new RegExp(`^Mortgage ${tag}`) })
  await expect(mortgage).toContainText('Ash owes $700.00 (35%)')

  // It was saved, not just shown: a fresh load reads it back, and it opens on its own split.
  await page.reload()
  await mortgage.click()
  const edit = page.getByRole('dialog', { name: 'Edit shared expense' })
  await expect(edit.getByLabel('You cover (%)')).toHaveValue('65')
  await edit.getByLabel('Paid by').selectOption('Ash')
  await edit.getByLabel(/^Split/).selectOption('All for you')
  await expect(edit.getByRole('status')).toHaveText('You owe Ash $2,000.00 of $2,000.00.')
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
