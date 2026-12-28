import { expect, it } from 'vitest'
import { formatShortDate, GONE_COPY, OFFLINE_COPY } from './feedback-copy'

it('shows a date as day and short month', () => {
  expect(formatShortDate(new Date('2026-12-14T04:00:00Z'))).toBe('14 Dec')
})

it('words a lost connection and a note that is already gone', () => {
  expect(OFFLINE_COPY).toMatch(/Could not reach the database/)
  expect(GONE_COPY).toBe('That note is already gone.')
})
