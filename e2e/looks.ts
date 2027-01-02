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
  // Made-up exchange rates, so that no test asks the real service for them.
  await page.route('**/api/money/rates', (route) =>
    route.fulfill({ json: { date: '2027-01-02', perSgd: { JPY: 125, MYR: 3.2 } } }),
  )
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
    const cut = [
      ...document.querySelectorAll<HTMLElement>('main *, [data-app-page] *, [role=dialog] *'),
    ]
      .filter(({ children, textContent }) => children.length === 0 && /\$\d/.test(textContent))
      // One pixel wide is what is only there to be read out, such as the amount of a small bubble.
      .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 1)
      .map(({ textContent }) => `cut off: ${textContent}`)
    return [...wide, ...cut]
  })
  expect(problems).toEqual([])
}

/** Nothing written is on top of something else, in the sheet that is open or on the page. */
export const expectNoOverlap = async (page: Page) => {
  const overlaps = await page.evaluate(() => {
    type Box = { left: number; top: number; right: number; bottom: number }
    const cross = (one: Box, other: Box): Box => ({
      left: Math.max(one.left, other.left),
      top: Math.max(one.top, other.top),
      right: Math.min(one.right, other.right),
      bottom: Math.min(one.bottom, other.bottom),
    })
    const root =
      [...document.querySelectorAll('[role=dialog]')].at(-1) ??
      document.querySelector('main, [data-app-page]')
    if (!root) return ['nothing to look at']
    /** What is left of a box once everything that cuts it off has. */
    const seen = (box: Box, from: Element | null) => {
      let left = box
      for (let each = from; each; each = each.parentElement) {
        if (getComputedStyle(each).overflow !== 'visible') {
          left = cross(left, each.getBoundingClientRect())
        }
      }
      return left
    }
    const lines: { text: string; box: Box; node: Node }[] = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const { currentNode: node } = walker
      const parent = node.parentElement
      const text = node.textContent?.trim()
      if (!text || !parent || !parent.checkVisibility({ opacityProperty: true })) continue
      // A main button that stays in reach covers what scrolls under it, on purpose.
      if (parent.closest('[data-over-page]')) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) lines.push({ text, node, box: seen(rect, parent) })
    }
    // Letters are less tall than their line, so lines may touch a little.
    const SLACK = 4
    return lines.flatMap(({ text, box, node }, index) =>
      lines
        .slice(index + 1)
        // Words shortened with dots count twice, whole and as shown.
        .filter((other) => other.node !== node)
        .filter((other) => {
          const shared = cross(box, other.box)
          return shared.right - shared.left > SLACK && shared.bottom - shared.top > SLACK
        })
        .map((other) => `“${text}” and “${other.text}”`),
    )
  })
  expect(overlaps).toEqual([])
}

/** Every button and field in the sheet that is open, or on the page, is big enough for a thumb. */
export const expectTappable = async (page: Page) => {
  const small = await page.evaluate(() => {
    const root =
      [...document.querySelectorAll('[role=dialog]')].at(-1) ??
      document.querySelector('main, [data-app-page]')
    const controls = root?.querySelectorAll<HTMLElement>('button, input, select, textarea, summary')
    return (
      [...(controls ?? [])]
        // A button opens the photo picker; the field behind it is only there for that.
        .filter((each) => each.checkVisibility() && !each.matches('[type=file]'))
        .map((each) => {
          // A tap on its label counts too, which is how a tick box gets its size.
          const isTick = each.matches('[type=checkbox], [type=radio]')
          const target = (isTick && each.closest('label')) || each
          const { width, height } = target.getBoundingClientRect()
          const name =
            each.getAttribute('aria-label') ?? (target.textContent?.trim() || each.tagName)
          // Five stops beside a slider that does the same: all at 44 they would cover each other.
          const isShortcut = each.closest('[data-shortcuts]') !== null
          return { name, width: Math.round(width), height: Math.round(height), isShortcut }
        })
        .filter(({ width, height, isShortcut }) => width < (isShortcut ? 40 : 44) || height < 44)
        .map(({ name, width, height }) => `${name} is ${width} × ${height}`)
    )
  })
  expect(small).toEqual([])
}

/*
 * These read the screen until it is right, since a sheet can still be on its way in. They are soft:
 * the other sizes and looks are checked too.
 */

/** All of a text can be read: nothing of it is cut off or shortened with dots. */
export const expectWhole = async (text: Locator) => {
  await expect(text.first()).toBeVisible()
  const cutOff = () =>
    text.evaluateAll((elements) =>
      elements
        .filter(
          ({ scrollWidth, clientWidth, scrollHeight, clientHeight }) =>
            scrollWidth > clientWidth + 1 || scrollHeight > clientHeight + 1,
        )
        .map(({ textContent }) => `cut off: ${textContent}`),
    )
  await expect.soft.poll(cutOff).toEqual([])
}

/** A button can be tapped as the screen stands, without scrolling to it first. */
export const expectInReach = async (button: Locator) => {
  const reach = () =>
    button.evaluate((element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect()
      if (top < 0 || bottom > window.innerHeight) {
        return `from ${Math.round(top)} to ${Math.round(bottom)} on a screen of ${window.innerHeight}`
      }
      const ends = [top + 4, bottom - 4].map((y) =>
        document.elementFromPoint((left + right) / 2, y),
      )
      return ends.every((each) => each && element.contains(each)) ? 'in reach' : 'covered'
    })
  await expect.soft.poll(reach).toBe('in reach')
}

/** The page does not show again under a button that lies over it, above the tab bar. */
export const expectNothingUnder = async (button: Locator) => {
  // In Glass the tab bar floats, and the page is meant to be seen around it.
  if ((await button.page().locator('html').getAttribute('data-hub-style')) === 'glass') return
  const isCovered = () =>
    button.evaluate((element) => {
      const { left, bottom } = element.getBoundingClientRect()
      const under = document.elementFromPoint(left + 24, bottom + 6)
      return under?.matches('[data-over-page]') ?? false
    })
  await expect.soft.poll(isCovered).toBe(true)
}

/** The form does not show again under the button of a sheet, down to the sheet's edge. */
export const expectNothingUnderInSheet = async (sheet: Locator) => {
  const isCovered = () =>
    sheet.evaluate((element) => {
      const { left, right, bottom } = element.getBoundingClientRect()
      const under = document.elementFromPoint((left + right) / 2, bottom - 4)
      return Boolean(under?.closest('[data-over-page]'))
    })
  await expect.soft.poll(isCovered).toBe(true)
}

/** Big enough for a thumb. */
export const expectThumbSized = async (target: Locator) => {
  const box = await target.boundingBox()
  expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual(44)
  expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44)
}

/**
 * Runs `visit` at every width, in light and dark, Classic and Glass. `snap` checks that what is on
 * the screen fits, that no words overlap and that everything can be tapped, and keeps a picture.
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
          await expectNoOverlap(page)
          await expectTappable(page)
          const file = `${name}-${size.width}-${look}-${colorScheme}.png`
          await page.screenshot({ path: `${PICTURES}/${file}`, animations: 'disabled' })
        })
      }
    }
  }
}
