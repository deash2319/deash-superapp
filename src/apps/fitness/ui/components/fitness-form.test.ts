import { describe, expect, it } from 'vitest'
import { readNumber, readText } from './fitness-form'

const formWith = (entries: Record<string, string>) => {
  const form = new FormData()
  for (const [key, value] of Object.entries(entries)) form.set(key, value)
  return form
}

describe('readNumber', () => {
  it('reads numbers and treats empty or bad input as missing', () => {
    const form = formWith({ a: ' 42.5 ', b: '', c: 'abc' })
    expect(readNumber(form, 'a')).toBe(42.5)
    expect(readNumber(form, 'b')).toBeNull()
    expect(readNumber(form, 'c')).toBeNull()
    expect(readNumber(form, 'missing')).toBeNull()
  })
})

describe('readText', () => {
  it('trims and treats missing as empty', () => {
    expect(readText(formWith({ note: '  hi ' }), 'note')).toBe('hi')
    expect(readText(formWith({}), 'note')).toBe('')
  })
})
