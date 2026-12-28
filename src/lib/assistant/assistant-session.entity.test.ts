import { describe, expect, it } from 'vitest'
import {
  TITLE_FROM_QUESTION_MAX,
  answeredTurns,
  isUnanswered,
  nextPosition,
  sessionTitleSchema,
  titleFromQuestion,
  type AssistantMessage,
} from './assistant-session.entity'

const at = new Date('2026-12-14T05:00:00.000Z')

const question = (id: string, position: number, text = id): AssistantMessage => ({
  id,
  position,
  role: 'user',
  text,
  replyToId: null,
  looked: [],
  createdAt: at,
})

const answer = (id: string, position: number, to: string, text = id): AssistantMessage => ({
  ...question(id, position, text),
  role: 'assistant',
  replyToId: to,
})

describe('titleFromQuestion', () => {
  it('keeps a short question as it is, on one line', () => {
    expect(titleFromQuestion('  Which tray\n am I on?  ')).toBe('Which tray am I on?')
  })

  it('cuts a long question at a word and marks the cut', () => {
    const title = titleFromQuestion(`How many breaks did Ash take ${'this week '.repeat(10)}`)
    expect(title.length).toBeLessThanOrEqual(TITLE_FROM_QUESTION_MAX)
    expect(title.endsWith('week…')).toBe(true)
  })

  it('cuts mid-word when there is no space to cut at', () => {
    const title = titleFromQuestion('a'.repeat(100))
    expect(title).toBe(`${'a'.repeat(TITLE_FROM_QUESTION_MAX - 1)}…`)
  })
})

describe('sessionTitleSchema', () => {
  it('trims a title and refuses an empty or too long one', () => {
    expect(sessionTitleSchema.parse('  Trays  ')).toBe('Trays')
    expect(sessionTitleSchema.safeParse('   ').success).toBe(false)
    expect(sessionTitleSchema.safeParse('a'.repeat(81)).success).toBe(false)
  })
})

describe('isUnanswered', () => {
  const messages = [question('q1', 1), answer('a1', 2, 'q1'), question('q2', 3)]

  it('marks only questions with no answer', () => {
    expect(isUnanswered(messages[0]!, messages)).toBe(false)
    expect(isUnanswered(messages[1]!, messages)).toBe(false)
    expect(isUnanswered(messages[2]!, messages)).toBe(true)
  })
})

describe('answeredTurns', () => {
  it('pairs each answered question with its answer, in order, and skips the rest', () => {
    const messages = [
      question('q3', 4, 'Third'),
      question('q1', 1, 'First'),
      answer('a1', 2, 'q1', 'One'),
      question('q2', 3, 'Never answered'),
      answer('a3', 5, 'q3', 'Three'),
    ]
    expect(answeredTurns(messages)).toEqual([
      { role: 'user', text: 'First' },
      { role: 'assistant', text: 'One' },
      { role: 'user', text: 'Third' },
      { role: 'assistant', text: 'Three' },
    ])
  })

  it('is empty for a new chat', () => {
    expect(answeredTurns([])).toEqual([])
  })
})

describe('nextPosition', () => {
  it('follows the highest position, starting at 1', () => {
    expect(nextPosition([])).toBe(1)
    expect(nextPosition([question('q1', 1), answer('a1', 4, 'q1')])).toBe(5)
  })
})
