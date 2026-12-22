'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  CATEGORY_KINDS,
  DINNER_PLANS,
  RSVPS,
  SIDES,
  WEDDING_EVENTS,
} from '../domain/wedding.constants'
import { isDateKey } from '../domain/wedding-day.entity'
import type { Category } from '../domain/wedding-category.entity'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import type { WeddingSettings } from '../domain/wedding-settings.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import {
  type AddGuestsInput,
  type CategoryInput,
  type DinnerPlanInput,
  type ExpenseInput,
  type GuestAnswerInput,
  type GuestSideInput,
  type WaitlistOrderInput,
  type MergeGuestsInput,
  type RenameGuestInput,
  type TagGuestsInput,
  type InviteInput,
  type SeatGuestInput,
  type TableInput,
  type TodoInput,
  type VendorInput,
  type WeddingContainer,
  type WeddingOverview,
} from './wedding.container'
import { openWedding } from './wedding.queries'

// The use cases check each draft; here only the ids and the shape are checked, so a bad
// request never reaches the database.
const idSchema = z.uuid()
const idsSchema = z.array(idSchema).min(1).max(1000)
const saveSchema = z.object({ id: idSchema.nullable(), draft: z.record(z.string(), z.unknown()) })

/** Runs one use case once the input looks right and the person is signed in to a household. */
const withWedding = async <T>(
  isValid: boolean,
  call: (app: WeddingContainer) => Promise<Result<T, WeddingError>>,
): Promise<Result<T, WeddingError>> => {
  if (!isValid) return { ok: false, error: 'invalid-input' }
  const app = await openWedding()
  if (!app.ok) return app
  return call(app.value)
}

/** The whole planner for the household, from the database. */
export const getWeddingOverviewAction = async (): Promise<Result<WeddingOverview, WeddingError>> =>
  withWedding(true, async (app) => ({ ok: true, value: await app.getOverview() }))

export const saveSettingsAction = async (
  settings: WeddingSettings,
): Promise<Result<WeddingSettings, WeddingError>> =>
  withWedding(true, (app) => app.saveSettings(settings))

export const saveInviteAction = async (input: InviteInput): Promise<Result<Invite, WeddingError>> =>
  withWedding(saveSchema.safeParse(input).success, (app) => app.saveInvite(input))

export const deleteInviteAction = async (id: string): Promise<Result<void, WeddingError>> =>
  withWedding(idSchema.safeParse(id).success, (app) => app.deleteInvite(id))

export const setDinnerPlanAction = async (
  input: DinnerPlanInput,
): Promise<Result<number, WeddingError>> =>
  withWedding(
    z
      .object({
        guestIds: idsSchema,
        plan: z.enum(DINNER_PLANS),
        replyBy: z.string().refine(isDateKey).nullable().optional(),
      })
      .safeParse(input).success,
    (app) => app.setDinnerPlan(input),
  )

export const setGuestAnswerAction = async (
  input: GuestAnswerInput,
): Promise<Result<number, WeddingError>> =>
  withWedding(
    z
      .object({ guestIds: idsSchema, event: z.enum(WEDDING_EVENTS), rsvp: z.enum(RSVPS) })
      .safeParse(input).success,
    (app) => app.setGuestAnswer(input),
  )

export const setWaitlistOrderAction = async (
  input: WaitlistOrderInput,
): Promise<Result<number, WeddingError>> =>
  withWedding(z.object({ guestIds: idsSchema }).safeParse(input).success, (app) =>
    app.setWaitlistOrder(input),
  )

export const setGuestSideAction = async (
  input: GuestSideInput,
): Promise<Result<number, WeddingError>> =>
  withWedding(
    z.object({ guestIds: idsSchema, side: z.enum(SIDES) }).safeParse(input).success,
    (app) => app.setGuestSide(input),
  )

export const renameGuestAction = async (
  input: RenameGuestInput,
): Promise<Result<Guest, WeddingError>> =>
  withWedding(z.object({ guestId: idSchema, name: z.string() }).safeParse(input).success, (app) =>
    app.renameGuest(input),
  )

export const mergeGuestsAction = async (
  input: MergeGuestsInput,
): Promise<Result<Guest, WeddingError>> =>
  withWedding(z.object({ keepId: idSchema, removeId: idSchema }).safeParse(input).success, (app) =>
    app.mergeGuests(input),
  )

export const addGuestsAction = async (
  input: AddGuestsInput,
): Promise<Result<Guest[], WeddingError>> =>
  withWedding(
    z
      .object({
        names: z.array(z.string()).min(1).max(300),
        side: z.enum(SIDES),
        categoryId: idSchema.nullable(),
        plan: z.enum(DINNER_PLANS),
      })
      .safeParse(input).success,
    (app) => app.addGuests(input),
  )

export const saveCategoryAction = async (
  input: CategoryInput,
): Promise<Result<Category, WeddingError>> =>
  withWedding(
    z
      .object({
        id: idSchema.nullable(),
        name: z.string(),
        kind: z.enum(CATEGORY_KINDS).optional(),
      })
      .safeParse(input).success,
    (app) => app.saveCategory(input),
  )

export const deleteCategoryAction = async (id: string): Promise<Result<void, WeddingError>> =>
  withWedding(idSchema.safeParse(id).success, (app) => app.deleteCategory(id))

export const tagGuestsAction = async (
  input: TagGuestsInput,
): Promise<Result<number, WeddingError>> =>
  withWedding(
    z.object({ guestIds: idsSchema, categoryId: idSchema, on: z.boolean() }).safeParse(input)
      .success,
    (app) => app.tagGuests(input),
  )

export const seatGuestAction = async (
  input: SeatGuestInput,
): Promise<Result<Guest, WeddingError>> =>
  withWedding(
    z.object({ guestId: idSchema, tableId: idSchema.nullable() }).safeParse(input).success,
    (app) => app.seatGuest(input),
  )

export const saveTableAction = async (input: TableInput): Promise<Result<Table, WeddingError>> =>
  withWedding(saveSchema.safeParse(input).success, (app) => app.saveTable(input))

export const deleteTableAction = async (id: string): Promise<Result<void, WeddingError>> =>
  withWedding(idSchema.safeParse(id).success, (app) => app.deleteTable(id))

export const saveVendorAction = async (input: VendorInput): Promise<Result<Vendor, WeddingError>> =>
  withWedding(saveSchema.safeParse(input).success, (app) => app.saveVendor(input))

export const deleteVendorAction = async (id: string): Promise<Result<void, WeddingError>> =>
  withWedding(idSchema.safeParse(id).success, (app) => app.deleteVendor(id))

export const saveExpenseAction = async (
  input: ExpenseInput,
): Promise<Result<Expense, WeddingError>> =>
  withWedding(saveSchema.safeParse(input).success, (app) => app.saveExpense(input))

export const deleteExpenseAction = async (id: string): Promise<Result<void, WeddingError>> =>
  withWedding(idSchema.safeParse(id).success, (app) => app.deleteExpense(id))

export const saveTodoAction = async (input: TodoInput): Promise<Result<Todo, WeddingError>> =>
  withWedding(saveSchema.safeParse(input).success, (app) => app.saveTodo(input))

export const setTodoDoneAction = async (input: {
  id: string
  isDone: boolean
}): Promise<Result<Todo, WeddingError>> =>
  withWedding(z.object({ id: idSchema, isDone: z.boolean() }).safeParse(input).success, (app) =>
    app.setTodoDone(input),
  )

export const deleteTodoAction = async (id: string): Promise<Result<void, WeddingError>> =>
  withWedding(idSchema.safeParse(id).success, (app) => app.deleteTodo(id))
