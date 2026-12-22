/**
 * Mappers turn a database row (snake_case, dates as text) into the shapes the app uses
 * (camelCase, Dates), and back. Rows are checked with zod on the way in, so a changed column
 * shows up as a clear error instead of a wrong number on screen.
 */
import { z } from 'zod'
import {
  CATEGORIES,
  CATEGORY_KINDS,
  DIETARY_NEEDS,
  RSVPS,
  SIDES,
} from '../domain/wedding.constants'
import type { Category, GuestCategory } from '../domain/wedding-category.entity'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import type { WeddingSettings } from '../domain/wedding-settings.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'

// `bigint` columns can come back as text, so amounts are coerced.
const cents = z.coerce.number().int()
const time = z.string().nullable()
const toDate = (value: string | null) => (value === null ? null : new Date(value))
const toIso = (value: Date | null) => (value === null ? null : value.toISOString())

/** How one kind of row is read from and written to its table. */
export type RowMapper<T> = {
  table: string
  columns: string
  toRow: (row: unknown) => T
  /** The columns to write; the household is added by the repository. */
  fromRow: (value: T) => Record<string, unknown>
}

export const SETTINGS_COLUMNS =
  'id, wedding_date, budget_cents, default_table_seats, dinner_pax_limit, reply_by'

const settingsRowSchema = z.object({
  id: z.string(),
  wedding_date: z.string().nullable(),
  budget_cents: cents.nullable(),
  default_table_seats: z.number().int(),
  dinner_pax_limit: z.number().int().nullable(),
  reply_by: z.string().nullable(),
})

export const toSettings = (row: unknown): WeddingSettings => {
  const parsed = settingsRowSchema.parse(row)
  return {
    weddingDate: parsed.wedding_date,
    budgetCents: parsed.budget_cents,
    defaultTableSeats: parsed.default_table_seats,
    dinnerPaxLimit: parsed.dinner_pax_limit,
    replyBy: parsed.reply_by,
  }
}

export const fromSettings = (settings: WeddingSettings) => ({
  wedding_date: settings.weddingDate,
  budget_cents: settings.budgetCents,
  default_table_seats: settings.defaultTableSeats,
  dinner_pax_limit: settings.dinnerPaxLimit,
  reply_by: settings.replyBy,
})

const inviteRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  notes: z.string().nullable(),
})

/** A group's own row; what each person answers is on their guest row (ADR-0011 amendment). */
export const INVITE_ROWS: RowMapper<Invite> = {
  table: 'invites',
  columns: 'id, name, notes',
  toRow: (row) => inviteRowSchema.parse(row),
  fromRow: (invite) => ({ id: invite.id, name: invite.name, notes: invite.notes }),
}

const guestRowSchema = z.object({
  id: z.string(),
  invite_id: z.string(),
  name: z.string(),
  position: z.number().int(),
  table_id: z.string().nullable(),
  seated_at: time,
  attends_church: z.boolean(),
  attends_dinner: z.boolean(),
  dinner_undecided: z.boolean(),
  church_rsvp: z.enum(RSVPS),
  church_check_back_on: z.string().nullable(),
  dinner_rsvp: z.enum(RSVPS),
  dinner_check_back_on: z.string().nullable(),
  reply_by: z.string().nullable(),
  waitlist_position: z.number().int().nullable(),
  dietary: z.array(z.enum(DIETARY_NEEDS)),
  dietary_other: z.string().nullable(),
  side: z.enum(SIDES),
  code: z.string().nullable(),
  phone: z.string().nullable(),
  template_id: z.string().nullable(),
})

/**
 * A person's row, with a church and a dinner answer apart (ADR-0020); the old `rsvp` and
 * `check_back_on` are neither read nor written. Their answer's who-and-when (`answered_at`, `answered_by`) is written only by the
 * guest page, so the planner never sends those columns.
 */
export const GUEST_ROWS: RowMapper<Guest> = {
  table: 'guests',
  columns:
    'id, invite_id, name, position, table_id, seated_at, attends_church, attends_dinner, dinner_undecided, church_rsvp, church_check_back_on, dinner_rsvp, dinner_check_back_on, reply_by, waitlist_position, dietary, dietary_other, side, code, phone, template_id',
  toRow: (row) => {
    const parsed = guestRowSchema.parse(row)
    return {
      id: parsed.id,
      inviteId: parsed.invite_id,
      name: parsed.name,
      position: parsed.position,
      tableId: parsed.table_id,
      seatedAt: toDate(parsed.seated_at),
      attendsChurch: parsed.attends_church,
      attendsDinner: parsed.attends_dinner,
      dinnerUndecided: parsed.dinner_undecided,
      churchRsvp: parsed.church_rsvp,
      churchCheckBackOn: parsed.church_check_back_on,
      dinnerRsvp: parsed.dinner_rsvp,
      dinnerCheckBackOn: parsed.dinner_check_back_on,
      replyBy: parsed.reply_by,
      waitlistPosition: parsed.waitlist_position,
      dietary: parsed.dietary,
      dietaryOther: parsed.dietary_other,
      side: parsed.side,
      code: parsed.code,
      phone: parsed.phone,
      templateId: parsed.template_id,
    }
  },
  fromRow: (guest) => ({
    id: guest.id,
    invite_id: guest.inviteId,
    name: guest.name,
    position: guest.position,
    table_id: guest.tableId,
    seated_at: toIso(guest.seatedAt),
    attends_church: guest.attendsChurch,
    attends_dinner: guest.attendsDinner,
    // Never a maybe while in for dinner; the database refuses both at once (ADR-0019).
    dinner_undecided: guest.attendsDinner ? false : guest.dinnerUndecided,
    church_rsvp: guest.churchRsvp,
    church_check_back_on: guest.churchCheckBackOn,
    dinner_rsvp: guest.dinnerRsvp,
    dinner_check_back_on: guest.dinnerCheckBackOn,
    reply_by: guest.replyBy,
    waitlist_position: guest.waitlistPosition,
    dietary: guest.dietary,
    dietary_other: guest.dietaryOther,
    side: guest.side,
    code: guest.code,
    phone: guest.phone,
    template_id: guest.templateId,
  }),
}

const categoryRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(CATEGORY_KINDS),
  position: z.number().int(),
})

/** A group people belong to (ADR-0019). Its message template is left to the template screens. */
export const CATEGORY_ROWS: RowMapper<Category> = {
  table: 'categories',
  columns: 'id, name, kind, position',
  toRow: (row) => categoryRowSchema.parse(row),
  fromRow: (category) => ({
    id: category.id,
    name: category.name,
    kind: category.kind,
    position: category.position,
  }),
}

const guestCategoryRowSchema = z.object({
  id: z.string(),
  guest_id: z.string(),
  category_id: z.string(),
})

export const GUEST_CATEGORY_ROWS: RowMapper<GuestCategory> = {
  table: 'guest_categories',
  columns: 'id, guest_id, category_id',
  toRow: (row) => {
    const parsed = guestCategoryRowSchema.parse(row)
    return { id: parsed.id, guestId: parsed.guest_id, categoryId: parsed.category_id }
  },
  fromRow: (link) => ({ id: link.id, guest_id: link.guestId, category_id: link.categoryId }),
}

const tableRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  seats: z.number().int(),
  position: z.number().int(),
})

export const TABLE_ROWS: RowMapper<Table> = {
  table: 'tables',
  columns: 'id, name, seats, position',
  toRow: (row) => tableRowSchema.parse(row),
  fromRow: (table) => ({
    id: table.id,
    name: table.name,
    seats: table.seats,
    position: table.position,
  }),
}

const vendorRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(CATEGORIES),
  contact_name: z.string().nullable(),
  phone: z.string().nullable(),
  notes: z.string().nullable(),
})

export const VENDOR_ROWS: RowMapper<Vendor> = {
  table: 'vendors',
  columns: 'id, name, category, contact_name, phone, notes',
  toRow: (row) => {
    const parsed = vendorRowSchema.parse(row)
    return {
      id: parsed.id,
      name: parsed.name,
      category: parsed.category,
      contactName: parsed.contact_name,
      phone: parsed.phone,
      notes: parsed.notes,
    }
  },
  fromRow: (vendor) => ({
    id: vendor.id,
    name: vendor.name,
    category: vendor.category,
    contact_name: vendor.contactName,
    phone: vendor.phone,
    notes: vendor.notes,
  }),
}

const expenseRowSchema = z.object({
  id: z.string(),
  description: z.string(),
  category: z.enum(CATEGORIES),
  amount_cents: cents,
  due_on: z.string().nullable(),
  paid_on: z.string().nullable(),
  vendor_id: z.string().nullable(),
  remind: z.boolean(),
})

export const EXPENSE_ROWS: RowMapper<Expense> = {
  table: 'expenses',
  columns: 'id, description, category, amount_cents, due_on, paid_on, vendor_id, remind',
  toRow: (row) => {
    const parsed = expenseRowSchema.parse(row)
    return {
      id: parsed.id,
      description: parsed.description,
      category: parsed.category,
      amountCents: parsed.amount_cents,
      dueOn: parsed.due_on,
      paidOn: parsed.paid_on,
      vendorId: parsed.vendor_id,
      remind: parsed.remind,
    }
  },
  fromRow: (expense) => ({
    id: expense.id,
    description: expense.description,
    category: expense.category,
    amount_cents: expense.amountCents,
    due_on: expense.dueOn,
    paid_on: expense.paidOn,
    vendor_id: expense.vendorId,
    remind: expense.remind,
  }),
}

const todoRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  is_done: z.boolean(),
  done_at: time,
  position: z.number().int(),
})

export const TODO_ROWS: RowMapper<Todo> = {
  table: 'todos',
  columns: 'id, title, is_done, done_at, position',
  toRow: (row) => {
    const parsed = todoRowSchema.parse(row)
    return {
      id: parsed.id,
      title: parsed.title,
      isDone: parsed.is_done,
      doneAt: toDate(parsed.done_at),
      position: parsed.position,
    }
  },
  fromRow: (todo) => ({
    id: todo.id,
    title: todo.title,
    is_done: todo.isDone,
    done_at: toIso(todo.doneAt),
    position: todo.position,
  }),
}
