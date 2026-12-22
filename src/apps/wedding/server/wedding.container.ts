import { getOverview } from '../application/wedding-get-overview.use-case'
import type { Clock, NewId } from '../application/wedding.ports'
import type { WeddingRepositories } from '../application/wedding-repositories.repository'
import { createMemoryRowRepository } from '../application/wedding-row.memory-repository'
import { addGuests } from '../application/wedding-add-guests.use-case'
import {
  mergeGuests,
  renameGuest,
  setDinnerPlan,
  setGuestAnswer,
  setGuestSide,
  setWaitlistOrder,
} from '../application/wedding-plan-dinner.use-case'
import {
  deleteCategory,
  saveCategory,
  tagGuests,
} from '../application/wedding-save-category.use-case'
import { deleteExpense, saveExpense } from '../application/wedding-save-expense.use-case'
import { deleteInvite, saveInvite } from '../application/wedding-save-invite.use-case'
import { saveSettings } from '../application/wedding-save-settings.use-case'
import { deleteTable, saveTable } from '../application/wedding-save-table.use-case'
import { deleteTodo, saveTodo, setTodoDone } from '../application/wedding-save-todo.use-case'
import { deleteVendor, saveVendor } from '../application/wedding-save-vendor.use-case'
import { seatGuest } from '../application/wedding-seat-guest.use-case'
import { createMemorySettingsRepository } from '../application/wedding-settings.memory-repository'
import {
  CATEGORY_ROWS,
  EXPENSE_ROWS,
  GUEST_CATEGORY_ROWS,
  GUEST_ROWS,
  INVITE_ROWS,
  TABLE_ROWS,
  TODO_ROWS,
  VENDOR_ROWS,
} from '../infrastructure/wedding.mappers'
import { createWeddingMocks } from '../infrastructure/wedding.mocks'
import {
  createSupabaseRowRepository,
  type WeddingSupabaseContext,
} from '../infrastructure/wedding-row.supabase-repository'
import { createSupabaseSettingsRepository } from '../infrastructure/wedding-settings.supabase-repository'

export type { WeddingOverview } from '../application/wedding-get-overview.use-case'
export type { AddGuestsInput } from '../application/wedding-add-guests.use-case'
export type {
  DinnerPlanInput,
  GuestAnswerInput,
  GuestSideInput,
  WaitlistOrderInput,
  MergeGuestsInput,
  RenameGuestInput,
} from '../application/wedding-plan-dinner.use-case'
export type { CategoryInput, TagGuestsInput } from '../application/wedding-save-category.use-case'
export type { ExpenseInput } from '../application/wedding-save-expense.use-case'
export type { InviteInput } from '../application/wedding-save-invite.use-case'
export type { TableInput } from '../application/wedding-save-table.use-case'
export type { TodoInput } from '../application/wedding-save-todo.use-case'
export type { VendorInput } from '../application/wedding-save-vendor.use-case'
export type { SeatGuestInput } from '../application/wedding-seat-guest.use-case'

type WeddingContainerOptions = { newId?: NewId; now?: Clock }

/** Composition root: every use case the screens call, on whichever repositories it is given. */
export const createWeddingContainer = (
  repositories: WeddingRepositories,
  { newId = () => crypto.randomUUID(), now = () => new Date() }: WeddingContainerOptions = {},
) => {
  const {
    settings,
    invites,
    guests,
    categories,
    guestCategories,
    tables,
    vendors,
    expenses,
    todos,
  } = repositories
  return {
    getOverview: getOverview(repositories),
    saveSettings: saveSettings({ settings }),
    saveInvite: saveInvite({ invites, guests, newId }),
    deleteInvite: deleteInvite({ invites, guests }),
    setDinnerPlan: setDinnerPlan({ guests }),
    setGuestAnswer: setGuestAnswer({ guests }),
    setWaitlistOrder: setWaitlistOrder({ guests }),
    setGuestSide: setGuestSide({ guests }),
    renameGuest: renameGuest({ invites, guests }),
    mergeGuests: mergeGuests({ invites, guests, guestCategories, newId }),
    addGuests: addGuests({ invites, guests, categories, guestCategories, newId }),
    saveCategory: saveCategory({ categories, newId }),
    deleteCategory: deleteCategory({ categories, guestCategories }),
    tagGuests: tagGuests({ guests, categories, guestCategories, newId }),
    seatGuest: seatGuest({ invites, guests, tables, now }),
    saveTable: saveTable({ tables, guests, newId }),
    deleteTable: deleteTable({ tables, guests }),
    saveVendor: saveVendor({ vendors, newId }),
    deleteVendor: deleteVendor({ vendors, expenses }),
    saveExpense: saveExpense({ expenses, vendors, newId }),
    deleteExpense: deleteExpense({ expenses }),
    saveTodo: saveTodo({ todos, newId }),
    setTodoDone: setTodoDone({ todos, now }),
    deleteTodo: deleteTodo({ todos }),
  }
}

export type WeddingContainer = ReturnType<typeof createWeddingContainer>

/** What the mock phase starts from: the sample planner, or nothing. */
export type WeddingMockStart = 'sample' | 'empty'

/** Memory repositories holding the sample planner, or empty ones. */
export const createMemoryWeddingRepositories = (
  start: WeddingMockStart,
  now: Date,
): WeddingRepositories => {
  const mocks = start === 'sample' ? createWeddingMocks(now) : null
  return {
    settings: createMemorySettingsRepository(mocks?.settings ?? null),
    invites: createMemoryRowRepository(mocks?.invites),
    guests: createMemoryRowRepository(mocks?.guests),
    categories: createMemoryRowRepository(mocks?.categories),
    guestCategories: createMemoryRowRepository(mocks?.guestCategories),
    tables: createMemoryRowRepository(mocks?.tables),
    vendors: createMemoryRowRepository(mocks?.vendors),
    expenses: createMemoryRowRepository(mocks?.expenses),
    todos: createMemoryRowRepository(mocks?.todos),
  }
}

/**
 * The same use cases on memory repositories, built in the browser. Used by the tests, and by
 * the screens when the app has no database set up (local work without Supabase settings).
 */
export const createMockWeddingContainer = (start: WeddingMockStart, now: Date) =>
  createWeddingContainer(createMemoryWeddingRepositories(start, now))

/** The use cases on the signed-in household's rows in Supabase. Built per request, on the server. */
export const createSupabaseWeddingContainer = (context: WeddingSupabaseContext) =>
  createWeddingContainer({
    settings: createSupabaseSettingsRepository(context),
    invites: createSupabaseRowRepository(context, INVITE_ROWS),
    guests: createSupabaseRowRepository(context, GUEST_ROWS),
    categories: createSupabaseRowRepository(context, CATEGORY_ROWS),
    guestCategories: createSupabaseRowRepository(context, GUEST_CATEGORY_ROWS),
    tables: createSupabaseRowRepository(context, TABLE_ROWS),
    vendors: createSupabaseRowRepository(context, VENDOR_ROWS),
    expenses: createSupabaseRowRepository(context, EXPENSE_ROWS),
    todos: createSupabaseRowRepository(context, TODO_ROWS),
  })
