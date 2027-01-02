import { describe, expect, it } from 'vitest'
import type { FriendSession, OpenCard } from './fitness-friend-card.entity'
import {
  ageText,
  isStillKept,
  KEEP_MS,
  measuresOf,
  musclesWorked,
  noTrainingWords,
  sessionDetail,
  sessionTitle,
  theirTime,
} from './fitness-friend-view.entity'

const card = (change: Partial<OpenCard> = {}): OpenCard => ({
  fc: 1,
  name: 'Ant',
  app: 'LifeLog',
  day: '2027-01-02',
  hour: 21,
  numbers: {},
  levels: {},
  ...change,
})
const session = (change: Partial<FriendSession> = {}): FriendSession => ({
  type: 'gym',
  title: '',
  minutes: null,
  km: null,
  muscles: [],
  ...change,
})

describe('measuresOf', () => {
  it('shows only what is shared, with what they care about first', () => {
    const shown = measuresOf(
      card({
        numbers: { kcal: 2050, water_ml: 1500, sleep_h: 7.25, steps: 10_000 },
        levels: { kcal: 4, protein: 2 },
        picks: ['protein', null],
      }),
    )
    expect(shown.map(({ label, amount, words }) => [label, amount, words])).toEqual([
      ['Protein', null, 'Halfway'],
      ['Calories', '2,050 kcal', 'Target reached'],
      ['Water', '1.5 L', null],
      ['Steps', '10,000', null],
      ['Sleep', '7.3 h', null],
    ])
  })

  it('never turns a missing number into a zero', () => {
    expect(measuresOf(card())).toEqual([])
    expect(measuresOf(card({ numbers: { kcal: null }, levels: { kcal: null } }))).toEqual([
      { key: 'kcal', label: 'Calories', amount: null, level: null, words: 'Nothing logged yet' },
    ])
  })
})

describe('training', () => {
  it('names a session, by its type when it has no title', () => {
    expect(sessionTitle(session({ title: 'Upper A' }))).toBe('Upper A')
    expect(sessionTitle(session({ type: 'swim' }))).toBe('Swim')
    expect(sessionDetail(session({ minutes: 30.4, km: 4.71 }))).toBe('30 min · 4.7 km')
    expect(sessionDetail(session())).toBe('')
  })

  it.each([
    ['nothing, when training is not shared', {}, null],
    ['nothing, when there is some', { sessions: [session()] }, null],
    ['a rest day as meant', { sessions: [], plan: 'rest' as const }, 'Rest day'],
    ['what is planned', { sessions: [], plan: 'run' as const }, 'Run planned today'],
    ['that there is none yet', { sessions: [] }, 'No workout yet today'],
  ])('says %s', (_, change, words) => {
    expect(noTrainingWords(card(change))).toBe(words)
  })

  it('colours every muscle of the regions worked', () => {
    const worked = musclesWorked(
      card({ sessions: [session({ muscles: ['chest'] }), session({ muscles: ['arms'] })] }),
    )
    expect([...worked]).toEqual(['chest', 'biceps', 'triceps', 'forearms'])
    expect(musclesWorked(card()).size).toBe(0)
  })
})

it.each([
  [card(), '9 pm where they are'],
  [card({ hour: 0 }), '12 am where they are'],
  [card({ hour: 12, day: '2027-01-01' }), 'Friday, 12 pm where they are'],
  [card({ day: '2027-99-99' }), '9 pm where they are'],
  [card({ hour: null }), null],
])('tells the time where they are', (one, words) => {
  expect(theirTime(one, '2027-01-02')).toBe(words)
})

it('keeps a card for two days, and none from the future', () => {
  const now = Date.parse('2027-01-02T12:00:00Z')
  expect(isStillKept({ readAt: now - KEEP_MS + 1 }, now)).toBe(true)
  expect(isStillKept({ readAt: now - KEEP_MS }, now)).toBe(false)
  expect(isStillKept({ readAt: now + KEEP_MS }, now)).toBe(false)
})

it.each([
  [0, 'just now'],
  [5, '5 min ago'],
  [125, '2 hr ago'],
  [1500, 'yesterday'],
  [-3, 'just now'],
])('%i minutes old reads "%s"', (minutes, words) => {
  expect(ageText(0, minutes * 60_000)).toBe(words)
})
