import {
  sortCategories,
  type Category,
  type GuestCategory,
} from '../domain/wedding-category.entity'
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
  /** Groups people belong to, in their order on screen. */
  categories: Category[]
  /** Who is in which group; only links between live people and live groups. */
  guestCategories: GuestCategory[]
  /** In their order on the Seating screen. */
  tables: Table[]
  /** By name. */
  vendors: Vendor[]
  expenses: Expense[]
  todos: Todo[]
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

const liveLinks = (
  links: readonly GuestCategory[],
  guests: readonly Guest[],
  categories: readonly Category[],
) => {
  const guestIds = new Set(guests.map((guest) => guest.id))
  const categoryIds = new Set(categories.map((category) => category.id))
  return links.filter((link) => guestIds.has(link.guestId) && categoryIds.has(link.categoryId))
}

export const getOverview =
  (repositories: WeddingRepositories) => async (): Promise<WeddingOverview> => {
    const [
      settings,
      invites,
      guests,
      categories,
      guestCategories,
      tables,
      vendors,
      expenses,
      todos,
    ] = await Promise.all([
      repositories.settings.find(),
      repositories.invites.list(),
      repositories.guests.list(),
      repositories.categories.list(),
      repositories.guestCategories.list(),
      repositories.tables.list(),
      repositories.vendors.list(),
      repositories.expenses.list(),
      repositories.todos.list(),
    ])
    return {
      settings: settings ?? { ...DEFAULT_SETTINGS },
      invites: invites.sort(byName),
      guests,
      categories: sortCategories(categories),
      guestCategories: liveLinks(guestCategories, guests, categories),
      tables: tables.sort((a, b) => a.position - b.position),
      vendors: vendors.sort(byName),
      expenses,
      todos,
    }
  }
