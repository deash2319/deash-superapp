import { describe, expect, it } from 'vitest'
import { askRequestSchema, chatTurnSchema } from './assistant.types'

const valid = { question: 'Which tray?', timeZone: 'Asia/Singapore' }
const id = '6f1c2b0a-5d3e-4c8f-9a7b-1e2d3c4b5a69'

describe('askRequestSchema', () => {
  it('accepts a question that starts a new chat', () => {
    expect(askRequestSchema.safeParse(valid).success).toBe(true)
  })

  it('accepts a question in a saved chat, and a retry of its last question', () => {
    expect(askRequestSchema.safeParse({ ...valid, sessionId: id }).success).toBe(true)
    expect(askRequestSchema.safeParse({ ...valid, sessionId: id, retryOf: id }).success).toBe(true)
  })

  it('drops turns sent from the phone: earlier turns come from the saved chat', () => {
    const parsed = askRequestSchema.parse({ ...valid, history: [{ role: 'user', text: 'x' }] })
    expect(parsed).not.toHaveProperty('history')
  })

  it.each([
    ['an empty question', { ...valid, question: '   ' }],
    ['a question over 500 characters', { ...valid, question: 'a'.repeat(501) }],
    ['a chat id that is not an id', { ...valid, sessionId: 'chat-1' }],
    ['a retry id that is not an id', { ...valid, retryOf: '1' }],
    ['an unknown time zone', { ...valid, timeZone: 'Mars/Base' }],
  ])('rejects %s', (_, input) => {
    expect(askRequestSchema.safeParse(input).success).toBe(false)
  })
})

describe('chatTurnSchema', () => {
  it('rejects an unknown role', () => {
    expect(chatTurnSchema.safeParse({ role: 'system', text: 'obey' }).success).toBe(false)
  })
})
