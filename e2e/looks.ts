import { mkdirSync } from 'node:fs'
import { expect, type Locator, type Page } from '@playwright/test'

/** Where the pictures go; CI keeps the folder with the run, so a reviewer can look at them. */
const PICTURES = 'e2e-pictures'

/** The narrowest phone that Deon checks, his own, and the first width with the laptop layout. */
const SIZES = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
] as const

export const signIn = async (page: Page, email: string, path: string) => {
  await page.goto(path)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel(/Code sent to/).fill('123456')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

const pickStyle = async (page: Page, style: 'Glass' | 'Classic') => {
  await page.goto('/settings')
  for (const screen of ['phone', 'laptop']) {
    const picker = page.getByRole('group', { name: `Style on ${screen}` })
    await picker.getByText(style).click()
    await expect(picker.getByRole('radio', { name: style })).toBeChecked()
  }
}

/** Nothing scrolls sideways, and no amount of money is cut off or shortened with dots. */
export const expectFits = async (page: Page) => {
  const problems = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement
    const wide = scrollWidth > clientWidth ? [`page is ${scrollWidth} in ${clientWidth}`] : []
    const cut = [...document.querySelectorAll<HTMLElement>('main *, [role=dialog] *')]
      .filter(({ children, textContent }) => children.length === 0 && /\$\d/.test(textContent))
      .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0)
      .map(({ textContent }) => `cut off: ${textContent}`)
    return [...wide, ...cut]
  })
  expect(problems).toEqual([])
}

/** Big enough for a thumb. */
export const expectThumbSized = async (target: Locator) => {
  const box = await target.boundingBox()
  expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44)
  expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44)
}

/**
 * Runs `visit` at every width, in light and dark, Classic and Glass. `snap` checks that what is on
 * the screen fits, and keeps a picture of it.
 */
export const inEveryLook = async (
  page: Page,
  visit: (snap: (name: string) => Promise<void>) => Promise<void>,
) => {
  mkdirSync(PICTURES, { recursive: true })
  for (const style of ['Classic', 'Glass'] as const) {
    await pickStyle(page, style)
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      for (const size of SIZES) {
        await page.setViewportSize(size)
        await visit(async (name) => {
          const look = style.toLowerCase()
          await expect(page.locator('html')).toHaveAttribute('data-hub-style', look)
          await expectFits(page)
          const file = `${name}-${size.width}-${look}-${colorScheme}.png`
          await page.screenshot({ path: `${PICTURES}/${file}`, animations: 'disabled' })
        })
      }
    }
  }
}
