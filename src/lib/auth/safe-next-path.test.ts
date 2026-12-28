import { describe, expect, it } from 'vitest'
import { safeNextPath } from './safe-next-path'

describe('safeNextPath', () => {
  it('keeps a path on this site', () => {
    expect(safeNextPath('/macros?day=1')).toBe('/macros?day=1')
  })

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil', '', null])(
    'falls back to the home page for %j',
    (value) => expect(safeNextPath(value)).toBe('/'),
  )
})
