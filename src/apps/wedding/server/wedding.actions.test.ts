import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import {
  addGuestsAction,
  deleteCategoryAction,
  deleteExpenseAction,
  deleteInviteAction,
  deleteTableAction,
  deleteTodoAction,
  deleteVendorAction,
  getWeddingOverviewAction,
  mergeGuestsAction,
  renameGuestAction,
  saveCategoryAction,
  setDinnerPlanAction,
  setGuestAnswerAction,
  setGuestSideAction,
  setWaitlistOrderAction,
  tagGuestsAction,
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

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('./wedding.container', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./wedding.container')>()),
  createSupabaseWeddingContainer: vi.fn(),
}))

const CLIENT = { name: 'own client' }

/** The shared viewer (ADR-0015): who is signed in, their household and their own client. */
const signIn = (claims: { sub: string } | null) => {
  vi.mocked(getViewer).mockResolvedValue(
    claims
      ? ({ ok: true, value: { client: CLIENT, userId: claims.sub, householdId: 'h1' } } as never)
      : { ok: false, error: 'signed-out' },
  )
}

const ID = 'c0ffee00-0000-4000-8000-000000000001'

beforeEach(() => {
  vi.clearAllMocks()
  signIn({ sub: 'u1' })
  // The real use cases on memory, so each action is run end to end without a database.
  vi.mocked(createSupabaseWeddingContainer).mockImplementation(() =>
    createMockWeddingContainer('empty', new Date(2030, 0, 15)),
  )
})

describe('opening the planner', () => {
  it('reads the household planner', async () => {
    const result = await getWeddingOverviewAction()
    expect(result).toMatchObject({ ok: true, value: { invites: [], tables: [] } })
    expect(createSupabaseWeddingContainer).toHaveBeenCalledWith({
      client: CLIENT,
      householdId: 'h1',
      userId: 'u1',
    })
  })

  it('needs someone signed in', async () => {
    signIn(null)
    expect(await getWeddingOverviewAction()).toEqual({ ok: false, error: 'signed-out' })
    expect(createSupabaseWeddingContainer).not.toHaveBeenCalled()
  })

  it('needs a household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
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
        dinnerPaxLimit: null,
        replyBy: null,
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
          dietary: [],
          dietaryOther: null,
          notes: null,
          people: [
            {
              id: null,
              name: 'One',
              attendsChurch: true,
              attendsDinner: true,
              churchRsvp: 'yes',
              dinnerRsvp: 'yes',
            },
          ],
          removedIds: [],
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
    expect(getViewer).not.toHaveBeenCalled()
  })

  it('stops when the person is signed out', async () => {
    signIn(null)
    expect(await deleteTodoAction(ID)).toEqual({ ok: false, error: 'signed-out' })
  })
})

describe('the dinner plan', () => {
  // One container for the whole test, so what one action saves the next can read.
  beforeEach(() => {
    const app = createMockWeddingContainer('empty', new Date(2030, 0, 15))
    vi.mocked(createSupabaseWeddingContainer).mockImplementation(() => app)
  })

  it('adds people, groups them, moves them and keeps one of two with a name', async () => {
    const group = await saveCategoryAction({ id: null, name: 'SAICO' })
    expect(group).toMatchObject({ ok: true, value: { name: 'SAICO' } })
    const categoryId = group.ok ? group.value.id : ''
    const added = await addGuestsAction({
      names: ['Mel', 'Mel'],
      side: 'ash',
      categoryId,
      plan: 'in',
    })
    expect(added).toMatchObject({ ok: true, value: [{ name: 'Mel' }, { name: 'Mel' }] })
    const [first, second] = added.ok ? added.value.map((guest) => guest.id) : []
    expect(await setDinnerPlanAction({ guestIds: [first!], plan: 'maybe' })).toEqual({
      ok: true,
      value: 1,
    })
    expect(await setWaitlistOrderAction({ guestIds: [first!] })).toEqual({ ok: true, value: 1 })
    expect(
      await setGuestAnswerAction({ guestIds: [second!], event: 'dinner', rsvp: 'yes' }),
    ).toEqual({ ok: true, value: 1 })
    expect(await setGuestSideAction({ guestIds: [second!], side: 'deon' })).toEqual({
      ok: true,
      value: 1,
    })
    expect(await tagGuestsAction({ guestIds: [first!], categoryId, on: false })).toEqual({
      ok: true,
      value: 1,
    })
    expect(await renameGuestAction({ guestId: second!, name: 'Mel Tan' })).toMatchObject({
      ok: true,
      value: { name: 'Mel Tan' },
    })
    expect(await mergeGuestsAction({ keepId: first!, removeId: second! })).toMatchObject({
      ok: true,
      value: { side: 'both', attendsDinner: true },
    })
    expect(await deleteCategoryAction(categoryId)).toEqual({ ok: true, value: undefined })
    const overview = await getWeddingOverviewAction()
    expect(overview).toMatchObject({ ok: true, value: { categories: [], guestCategories: [] } })
    expect(overview.ok && overview.value.guests).toHaveLength(1)
  })

  it('turns down a bad request before opening the database', async () => {
    const bad = { ok: false, error: 'invalid-input' }
    expect(await setDinnerPlanAction({ guestIds: ['guest-1'], plan: 'in' })).toEqual(bad)
    expect(await setDinnerPlanAction({ guestIds: [ID], plan: 'soon' as never })).toEqual(bad)
    expect(await setDinnerPlanAction({ guestIds: [ID], plan: 'in', replyBy: 'soon' })).toEqual(bad)
    expect(
      await setGuestAnswerAction({ guestIds: [ID], event: 'party' as never, rsvp: 'yes' }),
    ).toEqual(bad)
    expect(await setWaitlistOrderAction({ guestIds: [] })).toEqual(bad)
    expect(await setGuestSideAction({ guestIds: [], side: 'ash' })).toEqual(bad)
    expect(await renameGuestAction({ guestId: 'x', name: 'A' })).toEqual(bad)
    expect(await mergeGuestsAction({ keepId: ID, removeId: 'x' })).toEqual(bad)
    expect(await addGuestsAction({ names: [], side: 'ash', categoryId: null, plan: 'in' })).toEqual(
      bad,
    )
    expect(await saveCategoryAction({ id: 'x', name: 'A' })).toEqual(bad)
    expect(await deleteCategoryAction('x')).toEqual(bad)
    expect(await tagGuestsAction({ guestIds: [ID], categoryId: 'x', on: true })).toEqual(bad)
    expect(getViewer).not.toHaveBeenCalled()
  })
})
