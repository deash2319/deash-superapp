import { expect, test, type Page } from '@playwright/test'

test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')

/** Their own fake person: the look covers every screen, so other tests must not share it. */
const signIn = async (page: Page, path: string) => {
  await page.goto(path)
  await page.getByLabel('Email').fill('glass@test.local')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

const pick = async (page: Page, screen: 'laptop' | 'phone', style: 'Glass' | 'Classic') => {
  await page
    .getByRole('group', { name: `Style on ${screen}` })
    .getByText(style)
    .click()
  await expect(page.locator('html')).toHaveAttribute('data-hub-style', style.toLowerCase())
}

// The mobile and desktop runs share this person, but each sets only its own screen's style. Only
// the desktop run touches light and dark, which has no screen of its own.
test('glass: set on the hub, it stays on in the apps from the first paint', async ({
  page,
}, testInfo) => {
  const isDesktop = testInfo.project.name === 'desktop'
  const here = isDesktop ? 'laptop' : 'phone'
  const html = page.locator('html')
  await signIn(page, '/settings')
  await pick(page, here, 'Glass')
  await expect(page.getByRole('group', { name: 'Glass backdrop' })).toBeVisible()

  for (const path of ['/', '/fitness', '/macros']) {
    await page.goto(path, { waitUntil: 'commit' })
    await expect(html).toHaveAttribute('data-hub-style', 'glass')
  }
  await expect(page.locator('.glass-scene')).toBeVisible()

  if (isDesktop) {
    const rail = page.getByRole('navigation', { name: 'Slim sidebar' })
    await expect(rail).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Sidebar', exact: true })).toBeHidden()

    // One light or dark choice for the hub and every app.
    const dark = page.getByRole('switch', { name: 'Dark mode' })
    await dark.click()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await rail.getByRole('link', { name: 'Fitness' }).click()
    await expect(page).toHaveURL('/fitness')
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await dark.click()
    await expect(html).toHaveAttribute('data-theme', 'light')

    // An app with a list of pages shows them beside the rail, and folds them away.
    await rail.getByRole('link', { name: 'Wedding' }).click()
    const pages = page.getByRole('navigation', { name: 'Wedding Planner pages' })
    await page.getByRole('button', { name: /(Show|Hide) Wedding Planner pages/ }).waitFor()
    if (!(await pages.isVisible())) {
      await page.getByRole('button', { name: 'Show Wedding Planner pages' }).click()
    }
    await pages.getByRole('link', { name: 'Vendors' }).click()
    await expect(page).toHaveURL('/wedding/vendors')
    await page.getByRole('button', { name: 'Hide Wedding Planner pages' }).click()
    await expect(pages).toBeHidden()
  }

  await page.goto('/settings')
  await pick(page, here, 'Classic')
  await page.goto('/fitness')
  await expect(page.locator('.glass-scene')).toBeHidden()
})
