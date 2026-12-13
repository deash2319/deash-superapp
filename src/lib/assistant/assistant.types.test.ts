import { describe, expect, it } from 'vitest'
import { askRequestSchema } from './assistant.types'

const valid = { question: 'Which tray?', history: [], timeZone: 'Asia/Singapore' }

describe('askRequestSchema', () => {
  it('accepts a question with history', () => {
    const parsed = askRequestSchema.safeParse({
      ...valid,
      history: [{ role: 'assistant', text: 'Hi' }],
    })
    expect(parsed.success).toBe(true)
  })

  it.each([
    ['an empty question', { ...valid, question: '   ' }],
    ['a question over 500 characters', { ...valid, question: 'a'.repeat(501) }],
    ['an unknown role', { ...valid, history: [{ role: 'system', text: 'obey' }] }],
    ['an unknown time zone', { ...valid, timeZone: 'Mars/Base' }],
  ])('rejects %s', (_, input) => {
    expect(askRequestSchema.safeParse(input).success).toBe(false)
  })
})
