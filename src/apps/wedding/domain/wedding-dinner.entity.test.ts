import { describe, expect, it } from 'vitest'
import type { Category, GuestCategory } from './wedding-category.entity'
import {
  dinnerCounts,
  dinnerPlanOf,
  dinnerSections,
  findDuplicates,
  matchesDinnerFilters,
  NO_DINNER_FILTERS,
  normalizeName,
  parseNames,
  parsePaxLimit,
  paxStatus,
  planFields,
  sectionSummary,
  takesDinnerSeat,
  waitlistOf,
  withConsistentPlan,
  withDinnerPlan,
} from './wedding-dinner.entity'
import { NEW_GUEST_FIELDS, type Guest } from './wedding-invite.entity'

const guest = (id: string, overrides: Partial<Guest> = {}): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId: `invite-${id}`,
  name: id,
  position: 0,
  ...overrides,
})

const maybe = { attendsDinner: false, dinnerUndecided: true }
const out = { attendsDinner: false, dinnerUndecided: false }

describe('dinner plan', () => {
  it('reads in, maybe and church only from the two flags', () => {
    expect(dinnerPlanOf(guest('a'))).toBe('in')
    expect(dinnerPlanOf(guest('b', maybe))).toBe('maybe')
    expect(dinnerPlanOf(guest('c', out))).toBe('out')
    expect(planFields('in')).toEqual({ attendsDinner: true, dinnerUndecided: false })
    expect(planFields('maybe')).toEqual(maybe)
    expect(planFields('out')).toEqual(out)
  })

  it('never keeps a maybe on someone in for dinner', () => {
    expect(withConsistentPlan({ attendsDinner: true, dinnerUndecided: true })).toEqual({
      attendsDinner: true,
      dinnerUndecided: false,
    })
    const already = { attendsDinner: false, dinnerUndecided: true }
    expect(withConsistentPlan(already)).toBe(already)
  })

  it('frees the seat of anyone moved out of dinner, and keeps them at the church', () => {
    const seated = guest('a', { tableId: 't1', seatedAt: new Date(), attendsChurch: false })
    expect(withDinnerPlan(seated, 'maybe')).toMatchObject({
      ...maybe,
      tableId: null,
      seatedAt: null,
      attendsChurch: true,
    })
    expect(withDinnerPlan(seated, 'in')).toMatchObject({ tableId: 't1', attendsDinner: true })
  })

  it('taking someone off dinner resets only their dinner answer', () => {
    const answered = guest('a', {
      churchRsvp: 'yes',
      dinnerRsvp: 'maybe',
      dinnerCheckBackOn: '2027-02-01',
    })
    expect(withDinnerPlan(answered, 'out')).toMatchObject({
      churchRsvp: 'yes',
      dinnerRsvp: 'waiting',
      dinnerCheckBackOn: null,
    })
  })

  it('the switch to Dinner sets no personal date', () => {
    const waiting = guest('a', { ...maybe, waitlistPosition: 3 })
    expect(withDinnerPlan(waiting, 'in')).toMatchObject({ replyBy: null, waitlistPosition: null })
    const invitedLater = guest('b', { replyBy: '2027-04-01' })
    expect(withDinnerPlan(invitedLater, 'out').replyBy).toBe('2027-04-01')
    // Moving someone to the waitlist clears their own date.
    expect(withDinnerPlan(invitedLater, 'maybe').replyBy).toBeNull()
  })

  it('a church No with a dinner Yes still takes a seat', () => {
    expect(takesDinnerSeat(guest('a', { churchRsvp: 'no', dinnerRsvp: 'yes' }))).toBe(true)
  })

  it('a dinner No with a church Yes frees the seat', () => {
    expect(takesDinnerSeat(guest('a', { churchRsvp: 'yes', dinnerRsvp: 'no' }))).toBe(false)
  })

  it('counts a seat for everyone in who has not said No', () => {
    expect(takesDinnerSeat(guest('a'))).toBe(true)
    expect(takesDinnerSeat(guest('b', { dinnerRsvp: 'no' }))).toBe(false)
    expect(takesDinnerSeat(guest('c', maybe))).toBe(false)
  })
})

describe('dinnerCounts', () => {
  it('counts each plan, the headcount by side, and the headcount with the whole waitlist', () => {
    const counts = dinnerCounts([
      guest('a', { side: 'deon', churchRsvp: 'no' }),
      guest('b', { side: 'ash' }),
      guest('c', { side: 'ash', dinnerRsvp: 'no' }),
      guest('d', { ...maybe, side: 'both' }),
      guest('e', { ...maybe, churchRsvp: 'no' }),
      guest('f', out),
    ])
    expect(counts).toEqual({
      headcount: 2,
      in: 3,
      maybe: 2,
      out: 1,
      saidNo: 1,
      bySide: { deon: 1, ash: 1, both: 0 },
      withMaybes: 4,
    })
  })
})

describe('paxStatus', () => {
  it('has nothing to say without a limit', () => {
    expect(paxStatus(10, null)).toEqual({ tone: 'unset', left: null, over: null, fill: 0 })
  })

  it.each([
    [50, 'under', 50, 0, 0.5],
    [90, 'near', 10, 0, 0.9],
    [100, 'full', 0, 0, 1],
    [112, 'over', 0, 12, 1],
  ] as const)('%s of 100 is %s', (headcount, tone, left, over, fill) => {
    expect(paxStatus(headcount, 100)).toEqual({ tone, left, over, fill })
  })
})

describe('parsePaxLimit', () => {
  it('reads a whole number of people, blank as none, and turns down anything else', () => {
    expect(parsePaxLimit(' 180 ')).toBe(180)
    expect(parsePaxLimit('1,200')).toBe(1200)
    expect(parsePaxLimit('')).toBeNull()
    expect(parsePaxLimit('about 180')).toBe('invalid')
    expect(parsePaxLimit('0')).toBe('invalid')
    expect(parsePaxLimit('2001')).toBe('invalid')
  })
})

describe('names', () => {
  it('compares names without case, spaces or punctuation', () => {
    expect(normalizeName('  Jia  Yi. ')).toBe('jia yi')
    expect(normalizeName('Jian-Hong')).toBe('jian hong')
  })

  it('flags people who share a whole name, with the others of that name', () => {
    const nat = guest('n1', { name: 'Nat' })
    const nat2 = guest('n2', { name: 'nat ' })
    const natKoo = guest('n3', { name: 'Nat Koo' })
    const duplicates = findDuplicates([nat, nat2, natKoo, guest('x', { name: '' })])
    expect(duplicates.get('n1')).toEqual([nat2])
    expect(duplicates.get('n2')).toEqual([nat])
    expect(duplicates.has('n3')).toBe(false)
    expect(duplicates.has('x')).toBe(false)
  })

  it('reads pasted names, one a line or split by commas, without list numbers', () => {
    expect(parseNames('1. meena\n2) delynn\n\n- li yun, Bjorn\n•  Luke   Tan ')).toEqual([
      'meena',
      'delynn',
      'li yun',
      'Bjorn',
      'Luke Tan',
    ])
    expect(parseNames(' \n , ')).toEqual([])
  })
})

describe('filters and sections', () => {
  const categories: Category[] = [
    { id: 'c2', name: 'Work', kind: 'circle', position: 1 },
    { id: 'c1', name: 'Church friends', kind: 'circle', position: 0 },
  ]
  const links: GuestCategory[] = [
    { id: 'l1', guestId: 'ana', categoryId: 'c2' },
    { id: 'l2', guestId: 'ana', categoryId: 'c1' },
    { id: 'l3', guestId: 'ben', categoryId: 'c2' },
  ]
  const ana = guest('ana', { name: 'Ana', side: 'ash' })
  const ben = guest('ben', { name: 'Ben', side: 'deon', ...maybe })
  const cal = guest('cal', { name: 'Cal', ...out })

  it('narrows by plan, side, group, duplicates and name', () => {
    const context = { categoryIds: ['c1', 'c2'], isDuplicate: false }
    expect(matchesDinnerFilters(ana, NO_DINNER_FILTERS, context)).toBe(true)
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, plan: 'maybe' }, context)).toBe(false)
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, side: 'deon' }, context)).toBe(false)
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, categoryId: 'c2' }, context)).toBe(
      true,
    )
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, categoryId: 'c3' }, context)).toBe(
      false,
    )
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, categoryId: 'none' }, context)).toBe(
      false,
    )
    expect(
      matchesDinnerFilters(
        cal,
        { ...NO_DINNER_FILTERS, categoryId: 'none' },
        { categoryIds: [], isDuplicate: false },
      ),
    ).toBe(true)
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, duplicatesOnly: true }, context)).toBe(
      false,
    )
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, query: ' an' }, context)).toBe(true)
    expect(matchesDinnerFilters(ana, { ...NO_DINNER_FILTERS, query: 'bo' }, context)).toBe(false)
  })

  it('lists each person once, under their first group, with "No group" last', () => {
    const sections = dinnerSections([ben, cal, ana], categories, links)
    expect(sections.map((section) => [section.title, section.guests.map((g) => g.id)])).toEqual([
      ['Church friends', ['ana']],
      ['Work', ['ben']],
      ['No group', ['cal']],
    ])
    expect(dinnerSections([ana], categories, links).map((section) => section.key)).toEqual(['c1'])
  })

  it('sums up a section for its heading', () => {
    expect(sectionSummary([ana, ben, cal])).toBe('1 dinner · 1 waitlist · 1 church only')
    expect(sectionSummary([ana])).toBe('1 dinner')
  })
})

describe('waitlistOf', () => {
  it('lists the waitlist by place, people with none last, then by name', () => {
    const list = waitlistOf([
      guest('Cal', { ...maybe }),
      guest('Ana', { ...maybe, waitlistPosition: 1 }),
      guest('Ben', { ...maybe }),
      guest('Dee', { ...maybe, waitlistPosition: 0 }),
      guest('Eve'),
      guest('Fay', out),
    ])
    expect(list.map((each) => each.id)).toEqual(['Dee', 'Ana', 'Ben', 'Cal'])
  })
})
