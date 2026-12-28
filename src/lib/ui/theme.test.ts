// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const literalColour = /#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch|oklab)a?\(|-(white|black)\b/i

describe('theming', () => {
  it('keeps colours out of components, so every app can retheme them', () => {
    const folder = join(process.cwd(), 'src/lib/ui')
    const offenders = readdirSync(folder)
      .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
      .filter((file) => literalColour.test(readFileSync(join(folder, file), 'utf8')))
    expect(offenders).toEqual([])
  })
})
