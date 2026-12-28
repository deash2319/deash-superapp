import { describe, expect, it } from 'vitest'
import { newFromOthers } from './calendar-seen.entity'

describe('new since you were last here', () => {
  const events = [
    { id: '1', createdBy: 'ash' },
    { id: '2', createdBy: 'deon' },
    { id: '3', createdBy: 'ash' },
    { id: '4', createdBy: null },
  ]

  it('lists what the other person added and you have not seen', () => {
    expect(newFromOthers(events, 'deon', new Set(['3'])).map((e) => e.id)).toEqual(['1'])
  })
})
