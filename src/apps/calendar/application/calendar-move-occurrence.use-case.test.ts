import { beforeEach, describe, expect, it, vi } from 'vitest'
import { draftOf, type CalendarEvent } from '../domain/calendar-event.entity'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'
import { createMemoryEventRepository } from './calendar-event.memory-repository'
import { moveOccurrence, putBackOccurrence } from './calendar-move-occurrence.use-case'

const gym: CalendarEvent = {
  id: 'gym',
  title: 'gym',
  badgeId: 'b1',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 11, 7, 19),
  endsAt: new Date(2026, 11, 7, 20),
  recurrence: 'weekly',
  recursUntil: null,
  skippedDates: ['2026-12-14'],
  location: null,
  notes: null,
  link: null,
  createdBy: 'u2',
  createdAt: new Date(2026, 11, 1),
}
const was = draftOf(gym)
const draft = {
  ...was,
  startsAt: new Date(2026, 11, 22, 19),
  endsAt: new Date(2026, 11, 22, 20),
  recurrence: null,
}
const input = { id: 'gym', day: '2026-12-21', copyId: 'copy', draft, was }

const setUp = () => {
  const events = createMemoryEventRepository([gym])
  const badges = createMemoryBadgeRepository([
    { id: 'b1', memberId: 'u1', name: 'ash', colour: '#1f8a70', position: 0 },
  ])
  const deps = { events, badges, userId: 'u1', now: () => new Date(2026, 11, 20) }
  return { events, move: moveOccurrence(deps), putBack: putBackOccurrence(deps) }
}
let test: ReturnType<typeof setUp>
beforeEach(() => {
  test = setUp()
})

describe('moveOccurrence', () => {
  it('adds a one-off where it went and takes the day out of the series', async () => {
    expect(await test.move(input)).toEqual({ ok: true, value: undefined })
    expect(await test.events.findById('copy')).toMatchObject({
      ...draft,
      skippedDates: [],
      createdBy: 'u1',
    })
    expect(await test.events.findById('gym')).toMatchObject({
      ...was,
      skippedDates: ['2026-12-14', '2026-12-21'],
    })
  })

  it('leaves no copy behind when the other person changed the series meanwhile', async () => {
    const stored = await test.events.findById('gym')
    if (stored) await test.events.update({ ...stored, title: 'pilates' })
    expect(await test.move(input)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(await test.events.listLive()).toMatchObject([
      { title: 'pilates', skippedDates: ['2026-12-14'] },
    ])
  })

  it('does not bring back a day the other person just took out', async () => {
    expect(await test.move({ ...input, day: '2026-12-14' })).toEqual({
      ok: false,
      error: 'changed-meanwhile',
    })
    expect(await test.events.listLive()).toHaveLength(1)
  })

  it('takes the copy back when the series is gone, or cannot be reached', async () => {
    await test.events.softDelete(['gym'])
    expect(await test.move(input)).toEqual({ ok: false, error: 'not-found' })
    expect(await test.events.listLive()).toEqual([])

    test = setUp()
    vi.spyOn(test.events, 'update').mockRejectedValue(new Error('offline'))
    await expect(test.move(input)).rejects.toThrow('offline')
    expect(await test.events.listLive()).toMatchObject([{ id: 'gym' }])
  })

  it('takes a one-off only, for a badge there is', async () => {
    const repeating = { ...draft, recurrence: 'weekly' as const }
    expect(await test.move({ ...input, draft: repeating })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await test.move({ ...input, draft: { ...draft, badgeId: 'gone' } })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await test.events.listLive()).toHaveLength(1)
  })
})

describe('putBackOccurrence', () => {
  const back = { id: 'gym', day: '2026-12-21', copyId: 'copy', was: draft }

  it('undoes the move', async () => {
    await test.move(input)
    expect(await test.putBack(back)).toEqual({ ok: true, value: undefined })
    expect(await test.events.listLive()).toMatchObject([
      { id: 'gym', skippedDates: ['2026-12-14'] },
    ])
  })

  it('changes nothing once the other person edited the moved one', async () => {
    await test.move(input)
    const copy = await test.events.findById('copy')
    if (copy) await test.events.update({ ...copy, title: 'gym with a friend' })
    expect(await test.putBack(back)).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(await test.events.listLive()).toHaveLength(2)
    expect((await test.events.findById('gym'))?.skippedDates).toContain('2026-12-21')
  })

  it('refuses what is not a day', async () => {
    expect(await test.putBack({ ...back, day: 'monday' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
