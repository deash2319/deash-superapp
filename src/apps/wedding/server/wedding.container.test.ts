import { describe, expect, it } from 'vitest'
import { createMockWeddingContainer } from './wedding.container'

const now = new Date(2030, 0, 10, 9)

describe('the mock container', () => {
  it('starts from the sample planner or from nothing', async () => {
    const sample = await createMockWeddingContainer('sample', now).getOverview()
    expect(sample.invites).toHaveLength(12)
    expect(sample.settings.budgetCents).toBe(800000)
    const empty = await createMockWeddingContainer('empty', now).getOverview()
    expect(empty.invites).toEqual([])
    expect(empty.settings.weddingDate).toBeNull()
  })

  it('runs the use cases on the same memory', async () => {
    const container = createMockWeddingContainer('empty', now)
    const table = await container.saveTable({ id: null, draft: { name: 'Table 1', seats: 2 } })
    const invite = await container.saveInvite({
      id: null,
      draft: {
        name: 'Sample pair',
        attendsChurch: false,
        attendsDinner: true,
        rsvp: 'yes',
        dietary: [],
        dietaryOther: null,
        notes: null,
        guestNames: ['One', 'Two'],
      },
    })
    expect(table.ok && invite.ok).toBe(true)
    const { guests, tables } = await container.getOverview()
    const [first] = guests
    if (!first || !tables[0]) throw new Error('missing sample rows')
    expect(await container.seatGuest({ guestId: first.id, tableId: tables[0].id })).toMatchObject({
      ok: true,
    })
    await container.saveTodo({ id: null, draft: { title: 'Plan the seating' } })
    const { todos } = await container.getOverview()
    expect(todos).toHaveLength(1)
  })
})
