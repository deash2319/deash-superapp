import { describe, expect, it } from 'vitest'
import { createMockWeddingContainer, createSupabaseWeddingContainer } from './wedding.container'

const now = new Date(2030, 0, 10, 9)

type SupabaseClient = Parameters<typeof createSupabaseWeddingContainer>[0]['client']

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
        dietary: [],
        dietaryOther: null,
        notes: null,
        people: [
          {
            id: null,
            name: 'One',
            attendsChurch: false,
            attendsDinner: true,
            churchRsvp: 'yes',
            dinnerRsvp: 'yes',
          },
          {
            id: null,
            name: 'Two',
            attendsChurch: false,
            attendsDinner: true,
            churchRsvp: 'yes',
            dinnerRsvp: 'yes',
          },
        ],
        removedIds: [],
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

describe('the Supabase container', () => {
  it('reads every list from the household in the wedding schema', async () => {
    const tables: string[] = []
    const query: Record<string, unknown> = {}
    for (const method of ['select', 'eq', 'order', 'maybeSingle']) query[method] = () => query
    query.then = (resolve: (reply: unknown) => unknown) => resolve({ data: null, error: null })
    const client = {
      schema: (schema: string) => ({
        from: (table: string) => {
          tables.push(`${schema}.${table}`)
          return query
        },
      }),
    } as unknown as SupabaseClient
    const app = createSupabaseWeddingContainer({ client, householdId: 'h1', userId: 'u1' })
    const overview = await app.getOverview()
    expect(overview.invites).toEqual([])
    expect(overview.settings.defaultTableSeats).toBe(6)
    expect(tables.sort()).toEqual([
      'wedding.categories',
      'wedding.expenses',
      'wedding.guest_categories',
      'wedding.guests',
      'wedding.invites',
      'wedding.settings',
      'wedding.tables',
      'wedding.todos',
      'wedding.vendors',
    ])
  })
})
