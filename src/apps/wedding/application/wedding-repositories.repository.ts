import type { Category, GuestCategory } from '../domain/wedding-category.entity'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import type { RowRepository } from './wedding-row.repository'
import type { SettingsRepository } from './wedding-settings.repository'

/** Every list the planner keeps; the container builds them in memory or on Supabase. */
export type WeddingRepositories = {
  settings: SettingsRepository
  invites: RowRepository<Invite>
  guests: RowRepository<Guest>
  categories: RowRepository<Category>
  guestCategories: RowRepository<GuestCategory>
  tables: RowRepository<Table>
  vendors: RowRepository<Vendor>
  expenses: RowRepository<Expense>
  todos: RowRepository<Todo>
}
