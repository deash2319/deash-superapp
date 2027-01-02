import { expect, test } from '@playwright/test'
import { expectThumbSized, inEveryLook, signIn } from './looks'

test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')

// One person's look covers every screen and size, so one run visits them all.
test('money: fits every width in every look', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'sets its own sizes')
  test.slow()
  await signIn(page, 'looks@test.local', '/money/us')
  await expect(page.getByRole('button', { name: 'Add shared expense' })).toBeVisible()

  await inEveryLook(page, async (snap) => {
    await page.goto('/money/us')
    await page.getByRole('button', { name: 'Add shared expense' }).click()
    const form = page.getByRole('dialog', { name: 'Add shared expense' })
    await form.getByLabel('What was it').fill('Supper with a rather long name')
    await form.getByLabel('Amount', { exact: true }).fill('123456.78')
    await form.getByRole('button', { name: '35/65' }).click()
    await expectThumbSized(form.getByRole('slider', { name: 'Split' }))
    await snap('us-add')

    await page.goto('/money/settings/splits')
    await expect(page.getByRole('list', { name: 'Splits' })).toBeVisible()
    await snap('settings-splits')

    await page.goto('/money/settings/colours')
    await expect(page.getByRole('heading', { name: 'Colours', exact: true })).toBeVisible()
    await snap('settings-colours')
    await page.getByRole('button', { name: /^Us/ }).click()
    await page.getByText('Rust', { exact: true }).click()
    await expect(page.getByRole('radio', { name: 'Rust' })).toBeChecked()
    await expect(page.getByRole('button', { name: 'Use Rust' })).toBeVisible()
    await snap('settings-colours-pick')
  })
})

test('money: friends fit every width in every look', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'sets its own sizes')
  test.slow()
  await signIn(page, 'looks@test.local', '/money/us/friends')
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
    await page.goto('/money/us/friends')
    const friend = page.getByRole('link', { name })
    await expect(friend).toBeVisible()
    await snap('friends')
    await page.getByRole('button', { name: 'Add a friends’ bill' }).click()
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

    await page.goto('/money/us/friends/groups')
    await page.getByRole('button', { name: 'New group' }).click()
    await page.getByRole('button', { name: /^Icon/ }).click()
    await snap('friends-group')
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
  const html = await (await page.request.get('/money/us')).text()
  expect(html).toContain('data-money-colour="berry"')

  await inEveryLook(page, async (snap) => {
    await page.goto('/money/us')
    await expect(page.getByRole('button', { name: 'Add shared expense' })).toBeVisible()
    await snap('us-in-berry')
  })
  await page.goto('/money/settings/colours')
  await page.getByRole('button', { name: /^As it was/ }).click()
  await page.waitForLoadState('networkidle')
})
