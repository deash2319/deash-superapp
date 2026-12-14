import type { Expense } from '../domain/wedding-expense.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import { DEFAULT_SETTINGS, type WeddingSettings } from '../domain/wedding-settings.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import type { WeddingRepositories } from './wedding-repositories.repository'

/** Everything the screens show. The planner is small enough to read in one go. */
export type WeddingOverview = {
  settings: WeddingSettings
  /** By name. */
  invites: Invite[]
  guests: Guest[]
  /** In their order on the Seating screen. */
  tables: Table[]
  /** By name. */
  vendors: Vendor[]
  expenses: Expense[]
  todos: Todo[]
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

export const getOverview =
  (repositories: WeddingRepositories) => async (): Promise<WeddingOverview> => {
    const [settings, invites, guests, tables, vendors, expenses, todos] = await Promise.all([
      repositories.settings.find(),
      repositories.invites.list(),
      repositories.guests.list(),
      repositories.tables.list(),
      repositories.vendors.list(),
      repositories.expenses.list(),
      repositories.todos.list(),
    ])
    return {
      settings: settings ?? { ...DEFAULT_SETTINGS },
      invites: invites.sort(byName),
      guests,
      tables: tables.sort((a, b) => a.position - b.position),
      vendors: vendors.sort(byName),
      expenses,
      todos,
    }
  }
