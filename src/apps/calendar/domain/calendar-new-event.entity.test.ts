import { describe, expect, it } from 'vitest'
import { draftFromForm, formFromEvent } from './calendar-event-form.entity'
import { blankEvent, isNewEvent, slotOn, withStart, withSlot } from './calendar-new-event.entity'

const at = (day: number, hour: number, minutes = 0) => new Date(2026, 7, day, hour, minutes)
const slot = { startsAt: at(14, 19), endsAt: at(14, 20) }

describe('blankEvent', () => {
  it('opens the event form on its day and time, with nothing else filled in', () => {
    const blank = blankEvent(slot, 'mine')
    expect(isNewEvent(blank)).toBe(true)
    expect(formFromEvent(blank)).toMatchObject({
      title: '',
      badgeId: 'mine',
      when: 'timed',
      startDate: '2026-08-14',
      startTime: '19:00',
      hasEndTime: true,
      endTime: '20:00',
      recurrence: '',
    })
  })
})

describe('slotOn', () => {
  const now = at(10, 14, 10)

  it('takes 9am for an hour, or the next half hour today', () => {
    expect(slotOn(at(14, 0), now)).toEqual({ startsAt: at(14, 9), endsAt: at(14, 10) })
    expect(slotOn(at(10, 0), now)).toEqual({ startsAt: at(10, 14, 30), endsAt: at(10, 15, 30) })
  })

  it('takes 9am today too while that is still to come, and stays on the day late at night', () => {
    expect(slotOn(at(10, 0), at(10, 6))).toEqual({ startsAt: at(10, 9), endsAt: at(10, 10) })
    expect(slotOn(at(10, 0), at(10, 23, 40))).toEqual({ startsAt: at(10, 23), endsAt: at(11, 0) })
  })
})

describe('withStart', () => {
  const form = formFromEvent(blankEvent(slot, 'mine'))

  it('moves the end along, so the length stays', () => {
    expect(withStart(form, '21:15')).toMatchObject({ startTime: '21:15', endTime: '22:15' })
    expect(withStart(form, '23:30')).toMatchObject({ startTime: '23:30', endTime: '00:30' })
  })

  it('leaves the end alone when there is none, or while the time is half typed', () => {
    expect(withStart({ ...form, hasEndTime: false }, '21:00').endTime).toBe('20:00')
    expect(withStart(form, '')).toMatchObject({ startTime: '', endTime: '20:00' })
  })
})

describe('withSlot', () => {
  it('moves what was typed to another time and day', () => {
    const typed = { ...formFromEvent(blankEvent(slot, 'mine')), title: 'dinner', notes: 'book' }
    const moved = withSlot(typed, { startsAt: at(15, 23), endsAt: at(16, 0) })
    expect(moved).toMatchObject({
      title: 'dinner',
      notes: 'book',
      startDate: '2026-08-15',
      startTime: '23:00',
      endTime: '00:00',
    })
    expect(draftFromForm(moved).data).toMatchObject({ startsAt: at(15, 23), endsAt: at(16, 0) })
  })
})
