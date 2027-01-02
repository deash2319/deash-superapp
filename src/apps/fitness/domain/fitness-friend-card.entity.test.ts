import { describe, expect, it } from 'vitest'
import { cleanCard, friendName, plainText } from './fitness-friend-card.entity'

const open = (raw: object) => {
  const card = cleanCard({ fc: 1, name: 'Ant', ...raw })
  if (card.away) throw new Error('expected an open card')
  return card
}

describe('cleanCard', () => {
  it('keeps a whole card as it was sent', () => {
    const sent = {
      fc: 1,
      name: 'Sam',
      app: "Sam's tracker",
      day: '2027-01-02',
      hour: 21,
      plan: 'gym',
      sessions: [
        { type: 'gym', title: 'Upper A', minutes: 50, km: null, muscles: ['chest', 'back'] },
      ],
      numbers: { kcal: 2050, protein_g: 112, carbs_g: null },
      levels: { kcal: 4, protein: 3 },
      picks: ['protein', 'kcal'],
    }
    expect(cleanCard(sent)).toEqual(sent)
  })

  it('makes odd values safe', () => {
    const card = open({
      name: 'x'.repeat(99),
      numbers: { kcal: 'lots', steps: -4, stools: 2 },
      levels: { protein: 9 },
      picks: ['fat', 'weight', null, 'water', 'steps'],
      sessions: [{ type: 'zzz', minutes: 1e9 }, null],
      day: 'today',
      hour: 24,
      plan: 'party',
    })
    expect(card.name).toHaveLength(24)
    expect(card.numbers).toEqual({ kcal: null, steps: null })
    expect(card.levels).toEqual({ protein: null })
    expect(card.picks).toEqual(['fat', null, null, 'water'])
    const empty = { type: 'other', title: '', minutes: null, km: null, muscles: [] }
    expect(card.sessions).toEqual([empty, empty])
    expect(card).toMatchObject({ day: null, hour: null })
    expect(card).not.toHaveProperty('plan')
  })

  it('tells what is not shared from what is not logged yet', () => {
    const quiet = open({})
    expect(quiet).not.toHaveProperty('sessions')
    expect(quiet).not.toHaveProperty('picks')
    expect(quiet.numbers).toEqual({})
    const nothingYet = open({ sessions: [], numbers: { kcal: null } })
    expect(nothingYet.sessions).toEqual([])
    expect(nothingYet.numbers).toEqual({ kcal: null })
  })

  it('drops everything that is not on the list', () => {
    const text = JSON.stringify(
      cleanCard({
        fc: 1,
        name: 'Ant',
        weight_kg: 70,
        note: 'sore knee',
        targets: { kcal: 2000 },
        sessions: [{ type: 'run', note: 'knee hurt', location: 'East Coast' }],
      }),
    )
    expect(text).not.toMatch(/weight|knee|target|East Coast/)
  })

  it('keeps at most 8 sessions', () => {
    expect(open({ sessions: Array.from({ length: 12 }, () => ({})) }).sessions).toHaveLength(8)
  })

  it('says only who it is while sharing is paused', () => {
    expect(cleanCard({ fc: 1, name: 'Ant', away: true, numbers: { kcal: 1 } })).toEqual({
      fc: 1,
      name: 'Ant',
      app: '',
      away: true,
    })
  })

  it.each([null, 'hi', [], {}, { fc: 2 }])('refuses %j, which is not a v1 card', (raw) => {
    expect(() => cleanCard(raw)).toThrow('not a v1 card')
  })
})

it('reads text from others as plain and short', () => {
  expect(plainText(' A\u0000n\u202et ', 10)).toBe('Ant')
  expect(plainText(7, 10)).toBe('')
  expect(friendName('  ')).toBe('Friend')
})
