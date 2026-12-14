import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { findHouseholdId } from '../infrastructure/wedding-household.supabase-repository'
import {
  deleteExpenseAction,
  deleteInviteAction,
  deleteTableAction,
  deleteTodoAction,
  deleteVendorAction,
  getWeddingOverviewAction,
  saveExpenseAction,
  saveInviteAction,
  saveSettingsAction,
  saveTableAction,
  saveTodoAction,
  saveVendorAction,
  seatGuestAction,
  setTodoDoneAction,
} from './wedding.actions'
import { createMockWeddingContainer, createSupabaseWeddingContainer } from './wedding.container'

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('../infrastructure/wedding-household.supabase-repository', () => ({
  findHouseholdId: vi.fn(),
}))
vi.mock('./wedding.container', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./wedding.container')>()),
  createSupabaseWeddingContainer: vi.fn(),
}))

const signIn = (claims: object | null) => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: claims ? { claims } : null }) },
  } as never)
}

const ID = 'c0ffee00-0000-4000-8000-000000000001'

beforeEach(() => {
  vi.clearAllMocks()
  signIn({ sub: 'u1' })
  vi.mocked(findHouseholdId).mockResolvedValue('h1')
  // The real use cases on memory, so each action is run end to end without a database.
  vi.mocked(createSupabaseWeddingContainer).mockImplementation(() =>
    createMockWeddingContainer('empty', new Date(2030, 0, 15)),
  )
})

describe('opening the planner', () => {
  it('reads the household planner', async () => {
    const result = await getWeddingOverviewAction()
    expect(result).toMatchObject({ ok: true, value: { invites: [], tables: [] } })
    expect(findHouseholdId).toHaveBeenCalledWith(expect.anything(), 'u1')
    expect(createSupabaseWeddingContainer).toHaveBeenCalledWith(
      expect.objectContaining({ householdId: 'h1', userId: 'u1' }),
    )
  })

  it('needs Supabase and someone signed in', async () => {
    vi.mocked(supabaseEnv).mockReturnValue(null)
    expect(await getWeddingOverviewAction()).toEqual({ ok: false, error: 'signed-out' })
    signIn(null)
    expect(await getWeddingOverviewAction()).toEqual({ ok: false, error: 'signed-out' })
    expect(createSupabaseWeddingContainer).not.toHaveBeenCalled()
  })

  it('needs a household', async () => {
    vi.mocked(findHouseholdId).mockResolvedValue(null)
    expect(await getWeddingOverviewAction()).toEqual({ ok: false, error: 'no-household' })
  })
})

describe('changing the planner', () => {
  it('runs each use case for the household', async () => {
    expect(
      await saveSettingsAction({
        weddingDate: '2030-06-06',
        budgetCents: null,
        defaultTableSeats: 8,
      }),
    ).toMatchObject({ ok: true })
    expect(await saveTableAction({ id: null, draft: { name: 'Table 1', seats: 6 } })).toMatchObject(
      { ok: true, value: { name: 'Table 1' } },
    )
    expect(
      await saveInviteAction({
        id: null,
        draft: {
          name: 'Sample pair',
          attendsChurch: true,
          attendsDinner: true,
          rsvp: 'yes',
          dietary: [],
          dietaryOther: null,
          notes: null,
          guestNames: ['One'],
        },
      }),
    ).toMatchObject({ ok: true })
    expect(
      await saveVendorAction({
        id: null,
        draft: { name: 'Hall', category: 'venue', contactName: null, phone: null, notes: null },
      }),
    ).toMatchObject({ ok: true })
    expect(
      await saveExpenseAction({
        id: null,
        draft: {
          description: 'Deposit',
          category: 'venue',
          amountCents: 1000,
          dueOn: null,
          paidOn: null,
          vendorId: null,
          remind: true,
        },
      }),
    ).toMatchObject({ ok: true })
    expect(await saveTodoAction({ id: null, draft: { title: 'Book' } })).toMatchObject({ ok: true })
  })

  it('answers not found for ids the household does not have', async () => {
    const gone = { ok: false, error: 'not-found' }
    expect(await deleteInviteAction(ID)).toEqual(gone)
    expect(await deleteTableAction(ID)).toEqual(gone)
    expect(await deleteVendorAction(ID)).toEqual(gone)
    expect(await deleteExpenseAction(ID)).toEqual(gone)
    expect(await deleteTodoAction(ID)).toEqual(gone)
    expect(await setTodoDoneAction({ id: ID, isDone: true })).toEqual(gone)
    expect(await seatGuestAction({ guestId: ID, tableId: null })).toEqual(gone)
  })

  it('turns down a bad request before opening the database', async () => {
    const bad = { ok: false, error: 'invalid-input' }
    expect(await deleteInviteAction('not-an-id')).toEqual(bad)
    expect(await seatGuestAction({ guestId: ID, tableId: 'table-1' })).toEqual(bad)
    expect(await setTodoDoneAction({ id: ID, isDone: 'yes' as never })).toEqual(bad)
    expect(await saveTableAction({ id: 'table-1', draft: { name: 'T', seats: 2 } })).toEqual(bad)
    expect(await saveTodoAction(null as never)).toEqual(bad)
    expect(createClient).not.toHaveBeenCalled()
  })

  it('stops when the person is signed out', async () => {
    signIn(null)
    expect(await deleteTodoAction(ID)).toEqual({ ok: false, error: 'signed-out' })
  })
})
