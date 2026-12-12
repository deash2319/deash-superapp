import { describe, expect, it } from 'vitest'
import { cleanNote, cleanText } from './money-text.entity'

describe('cleanText', () => {
  it('trims and collapses spaces', () => {
    expect(cleanText('  Sheng   Siong ', 40)).toBe('Sheng Siong')
  })

  it('refuses empty or too-long text', () => {
    expect(cleanText('   ', 40)).toBeNull()
    expect(cleanText('abcdef', 5)).toBeNull()
  })
})

describe('cleanNote', () => {
  it('treats empty as no note and too long as invalid', () => {
    expect(cleanNote('', 10)).toBeNull()
    expect(cleanNote(null, 10)).toBeNull()
    expect(cleanNote(' hi ', 10)).toBe('hi')
    expect(cleanNote('x'.repeat(11), 10)).toBeUndefined()
  })
})
