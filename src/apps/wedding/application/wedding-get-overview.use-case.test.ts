import { expect, it } from 'vitest'
import type { Category, GuestCategory } from '../domain/wedding-category.entity'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import { getOverview } from './wedding-get-overview.use-case'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { createMemorySettingsRepository } from './wedding-settings.memory-repository'

const invite = (id: string, name: string) => ({ id, name }) as Invite
const vendor = (id: string, name: string) => ({ id, name }) as Vendor

it('reads every list, sorted for the screens, with default settings until saved', async () => {
  const overview = await getOverview({
    settings: createMemorySettingsRepository(),
    invites: createMemoryRowRepository([invite('b', 'zoe'), invite('a', 'Ana')]),
    guests: createMemoryRowRepository<Guest>(),
    categories: createMemoryRowRepository<Category>(),
    guestCategories: createMemoryRowRepository<GuestCategory>(),
    tables: createMemoryRowRepository<Table>([
      { id: 't2', name: 'Two', seats: 6, position: 1 },
      { id: 't1', name: 'One', seats: 6, position: 0 },
    ]),
    vendors: createMemoryRowRepository([vendor('v2', 'Venue'), vendor('v1', 'band')]),
    expenses: createMemoryRowRepository<Expense>(),
    todos: createMemoryRowRepository<Todo>(),
  })()
  expect(overview.settings).toEqual({
    weddingDate: null,
    budgetCents: null,
    defaultTableSeats: 6,
    dinnerPaxLimit: null,
    replyBy: null,
  })
  expect(overview.invites.map((each) => each.id)).toEqual(['a', 'b'])
  expect(overview.tables.map((each) => each.id)).toEqual(['t1', 't2'])
  expect(overview.vendors.map((each) => each.id)).toEqual(['v1', 'v2'])
})
