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
  })
})
