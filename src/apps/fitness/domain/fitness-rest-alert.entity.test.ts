import { describe, expect, it } from 'vitest'
import { isRestAlertDue, REST_PRESETS, restAlertMessage } from './fitness-rest-alert.entity'

describe('rest alerts', () => {
  const dueAt = new Date('2026-12-15T12:00:00Z')

  it('are due once the rest is over, for two minutes', () => {
    expect(isRestAlertDue({ dueAt }, new Date('2026-12-15T11:59:59Z'))).toBe(false)
    expect(isRestAlertDue({ dueAt }, dueAt)).toBe(true)
    expect(isRestAlertDue({ dueAt }, new Date('2026-12-15T12:01:59Z'))).toBe(true)
    expect(isRestAlertDue({ dueAt }, new Date('2026-12-15T12:02:00Z'))).toBe(false)
  })

  it('name the exercise and open Today, replacing an older alert', () => {
    expect(restAlertMessage('Bench press')).toEqual({
      title: 'Rest over',
      body: 'Time for your next set of Bench press.',
      url: '/fitness',
      tag: 'fitness-rest',
    })
  })

  it('offer one to three minutes as presets', () => {
    expect(REST_PRESETS).toEqual([60, 90, 120, 180])
  })
})
