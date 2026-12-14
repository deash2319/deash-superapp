'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import type { WeddingError } from '../domain/wedding.constants'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import type { WeddingSettings } from '../domain/wedding-settings.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import { findHouseholdId } from '../infrastructure/wedding-household.supabase-repository'
import {
  createSupabaseWeddingContainer,
  type ExpenseInput,
  type InviteInput,
  type SeatGuestInput,
  type TableInput,
  type TodoInput,
  type VendorInput,
  type WeddingContainer,
  type WeddingOverview,
} from './wedding.container'

/**
 * Every data action starts here: who is signed in, and which household they are in. Then it
 * builds the use cases on Supabase for that person. The browser never talks to the database
 * itself; it calls these actions, and row-level security checks every query again.
 */
const openWedding = async (): Promise<Result<WeddingContainer, WeddingError>> => {
  if (!supabaseEnv()) return { ok: false, error: 'signed-out' }
  const client = await createClient()
  const { data } = await client.auth.getClaims()
  const userId = data?.claims.sub
  if (!userId) return { ok: false, error: 'signed-out' }
  const householdId = await findHouseholdId(client, userId)
  if (!householdId) return { ok: false, error: 'no-household' }
  return { ok: true, value: createSupabaseWeddingContainer({ client, householdId, userId }) }
}

// The use cases check each draft; here only the ids and the shape are checked, so a bad
// request never reaches the database.
const idSchema = z.uuid()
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
