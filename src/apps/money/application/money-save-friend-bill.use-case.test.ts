import { describe, expect, it } from 'vitest'
import { createMemoryFriendBillRepository } from './money-friend-bill.memory-repository'
import { saveFriendBill, type FriendBillDraft } from './money-save-friend-bill.use-case'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }
const now = new Date(2026, 11, 12)

const setup = () => {
  const friends = createMemoryFriendBillRepository()
  return { friends, run: saveFriendBill({ people, friends, now: () => now }) }
}

const draft = (overrides: Partial<FriendBillDraft> = {}): FriendBillDraft => ({
  id: 'f1',
  isNew: true,
  owedTo: 'me',
  spentOn: '2026-12-10',
  description: '  Hotpot   dinner ',
  note: null,
  people: [
    { id: 'p1', name: ' Robin ', owesCents: 3000, paidCents: 1000 },
    { id: 'p2', name: 'Sam', owesCents: 3001, paidCents: 0 },
  ],
  ...overrides,
})

const refused = { ok: false, error: 'invalid-input' }

describe('saveFriendBill', () => {
  it('adds what friends owe, with what each has paid already', async () => {
    const { friends, run } = setup()
    expect((await run(draft())).ok).toBe(true)
    expect(await friends.list()).toEqual([
      {
        id: 'f1',
        owedTo: 'me',
        spentOn: '2026-12-10',
        description: 'Hotpot dinner',
        note: null,
        people: [
          { id: 'p1', name: 'Robin', owesCents: 3000, paidCents: 1000, position: 0 },
          { id: 'p2', name: 'Sam', owesCents: 3001, paidCents: 0, position: 1 },
        ],
        createdBy: 'me',
        createdAt: now,
      },
    ])
  })

  it('can be owed to Ash though you log it', async () => {
    const { run } = setup()
    expect(await run(draft({ owedTo: 'partner' }))).toMatchObject({
      value: { owedTo: 'partner', createdBy: 'me' },
    })
  })

  it('sent twice, adds it once', async () => {
    const { friends, run } = setup()
    await run(draft())
    await run(draft())
    expect(await friends.list()).toHaveLength(1)
  })

  it('on edit, keeps a payment recorded while the form was open', async () => {
    const { friends, run } = setup()
    await run(draft())
    await friends.setPaid('f1', 'p1', 2500)
    const edit = draft({
      isNew: false,
      people: [
        { id: 'p1', name: 'Robin', owesCents: 2000, paidCents: 1000 },
        { id: 'p3', name: 'Kit', owesCents: 4000, paidCents: 500 },
      ],
    })
    expect(await run(edit)).toMatchObject({
      value: {
        people: [
          { id: 'p1', owesCents: 2000, paidCents: 2500, position: 0 },
          { id: 'p3', owesCents: 4000, paidCents: 500, position: 1 },
        ],
      },
    })
  })

  it('does not bring back a bill the other person deleted', async () => {
    const { friends, run } = setup()
    await run(draft())
    await friends.softDelete('f1')
    expect(await run(draft({ isNew: false }))).toEqual({ ok: false, error: 'not-found' })
    expect(await friends.list()).toEqual([])
  })

  it.each([
    ['no name for it', { description: ' ' }],
    ['a bad day', { spentOn: '2026-02-30' }],
    ['someone outside the household', { owedTo: 'stranger' }],
    ['nobody owing', { people: [] }],
    ['a note that is too long', { note: 'x'.repeat(201) }],
  ])('refuses %s', async (_, overrides) => {
    expect(await setup().run(draft(overrides))).toEqual(refused)
  })

  it.each([
    ['no name', { name: '' }],
    ['a name that is too long', { name: 'x'.repeat(41) }],
    ['nothing owed', { owesCents: 0 }],
    ['part of a cent', { owesCents: 10.5 }],
    ['a negative payment', { paidCents: -1 }],
  ])('refuses a person with %s', async (_, overrides) => {
    const person = { id: 'p1', name: 'Robin', owesCents: 100, paidCents: 0, ...overrides }
    expect(await setup().run(draft({ people: [person] }))).toEqual(refused)
  })

  it('refuses the same person line twice, or too many people', async () => {
    const person = { id: 'p1', name: 'Robin', owesCents: 100, paidCents: 0 }
    expect(await setup().run(draft({ people: [person, person] }))).toEqual(refused)
    const crowd = Array.from({ length: 51 }, (_, index) => ({ ...person, id: `p${index}` }))
    expect(await setup().run(draft({ people: crowd }))).toEqual(refused)
  })
})
