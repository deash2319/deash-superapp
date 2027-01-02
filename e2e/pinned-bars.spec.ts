import { expect, test } from '@playwright/test'
import { signIn } from './looks'

test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'needs the fake sign-in server')

/** An iPhone 15: the island at the top and the home line at the bottom. */
const ISLAND = 59
const HOME_LINE = 34

test('bars: solid and at the very bottom of a phone, in Classic and Glass', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'a phone’s bars')
  await page.setViewportSize({ width: 393, height: 852 })
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: ISLAND, topMax: ISLAND, bottom: HOME_LINE, bottomMax: HOME_LINE },
  })
  await signIn(page, 'bars@test.local', '/settings')
  await expect(page.getByRole('group', { name: 'Style on phone' })).toBeVisible()

  for (const style of ['Glass', 'Classic'] as const) {
    await page.goto('/settings')
    await page.getByRole('group', { name: 'Style on phone' }).getByText(style).click()
    await expect(page.locator('html')).toHaveAttribute('data-hub-style', style.toLowerCase())
    for (const path of ['/', '/calendar', '/fitness', '/macros', '/money', '/nook', '/wedding']) {
      await page.goto(path)
      const bar = page.locator('[data-bottom-bar]')
      await expect(bar).toBeVisible()
      const look = await bar.evaluate((element) => {
        const { left, right, bottom } = element.getBoundingClientRect()
        // Painting the colour says how solid it is, however the browser writes it.
        const pen = document.createElement('canvas').getContext('2d')
        if (pen) {
          pen.fillStyle = getComputedStyle(element).backgroundColor
          pen.fillRect(0, 0, 1, 1)
        }
        return {
          gaps: [left, innerWidth - right, innerHeight - bottom].map(Math.round),
          solid: pen?.getImageData(0, 0, 1, 1).data[3],
          cover: Math.round(
            document.querySelector('[data-top-cover]')?.getBoundingClientRect().height ?? 0,
          ),
        }
      })
      expect(look, `${style} ${path}`).toMatchObject({
        gaps: [0, 0, 0],
        solid: 255,
        cover: ISLAND,
      })
    }
  }
})
