import { describe, expect, it } from 'vitest'
import { toDateKey } from '../domain/macros-day.entity'
import { createMacrosMocks, MOCK_PERSON_ID } from './macros.mocks'

const NOW = new Date(2026, 11, 12, 20)
const TODAY = toDateKey(NOW)

describe('createMacrosMocks', () => {
  const entries = createMacrosMocks(NOW)

  it("starts today with the design's three foods", () => {
    const today = entries.filter((entry) => entry.eatenOn === TODAY)
    expect(today.map((entry) => entry.name)).toEqual([
      'Kaya toast, kopi',
      'Chicken rice',
      'Bubble tea',
    ])
    expect(today.reduce((sum, entry) => sum + entry.nutrition.calories, 0)).toBe(1430)
  })

  it('covers two weeks with one empty day', () => {
    const days = new Set(entries.map((entry) => entry.eatenOn))
    expect(days.size).toBe(13)
    expect(days.has('2026-12-09')).toBe(false)
  })

  it('never logs food later than now', () => {
    const morning = createMacrosMocks(new Date(2026, 11, 12, 9))
    const today = morning.filter((entry) => entry.eatenOn === TODAY)
    expect(today.map((entry) => entry.name)).toEqual(['Kaya toast, kopi'])
  })

  it('marks AI entries as all eaten with a confidence, and hand entries with neither', () => {
    for (const entry of entries) {
      expect(entry.personId).toBe(MOCK_PERSON_ID)
      if (entry.estimateSource === 'ai') {
        expect(entry.eatenPercent).toBe(100)
        expect(entry.aiConfidence).toBe('medium')
      } else {
        expect(entry.eatenPercent).toBeNull()
        expect(entry.aiConfidence).toBeNull()
      }
    }
  })

  it('gives every entry its own id', () => {
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length)
  })
})
