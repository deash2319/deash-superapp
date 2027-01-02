import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { fromLocalDateTime } from '../../domain/money-month.entity'
import type { SharedExpenseDraft } from '../../domain/money-shared-expense-draft.entity'
import { MONEY_ERRORS } from '../../domain/money.constants'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import { testBill } from '../../domain/money-shared-expense.fixture'
import { createMockMoneyContainer, type MoneyServerActions } from '../../server/money.container'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { ERROR_COPY, MoneyStore, refusedLine } from './money-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const today = new Date(2026, 11, 20, 12)
const wrapper = ({ children }: { children: ReactNode }) => (
  <MoneyStore start="sample" today={today}>
    {children}
  </MoneyStore>
)

const renderStore = async () => {
  const hook = renderHook(() => useMoneyStore(), { wrapper })
  await waitFor(() => expect(hook.result.current).toBeTruthy())
  return hook.result
}

describe('MoneyStore', () => {
  it('shows a loading state, then the children', async () => {
    render(
      <MoneyStore start="sample" today={today}>
        <p>Loaded</p>
      </MoneyStore>,
    )
    expect(screen.queryByText('Loaded')).not.toBeInTheDocument()
    expect(await screen.findByText('Loaded')).toBeInTheDocument()
  })

  it('opens on the current month and moves to another', async () => {
    const store = await renderStore()
    expect(store.current.month).toBe('2026-12')
    expect(store.current.thisMonth).toBe('2026-12')
    const november = await createMockMoneyContainer('sample', today).getOverview({
      month: '2026-11',
      today,
    })
    act(() => store.current.setMonth('2026-11'))
    await waitFor(() => expect(store.current.data.month).toBe('2026-11'))
    expect(store.current.data.mine.totalCents).toBe(november.mine.totalCents)
  })

  it('runs an action, refreshes, and gives back its result', async () => {
    const store = await renderStore()
    const before = store.current.data.mine.transactions.length
    let saved = false
    await act(async () => {
      const result = await store.current.run((app) =>
        app.saveTransaction({
          id: null,
          spentOn: '2026-12-19',
          description: 'Toast Box',
          amountCents: 840,
          kind: 'spend',
          categoryId: null,
          note: null,
        }),
      )
      saved = result.ok
    })
    expect(saved).toBe(true)
    expect(store.current.data.mine.transactions).toHaveLength(before + 1)
  })

  it('gives back the error when an action fails', async () => {
    const store = await renderStore()
    let error = ''
    await act(async () => {
      const result = await store.current.run((app) => app.deleteTransaction('nope'))
      error = result.ok ? '' : result.error
    })
    expect(error).toBe('not-found')
  })

  it('starts again from nothing when asked', async () => {
    const store = await renderStore()
    act(() => store.current.restart('empty'))
    await waitFor(() => expect(store.current.data.mine.transactions).toHaveLength(0))
  })

  it('has words for every error', () => {
    for (const error of MONEY_ERRORS) expect(ERROR_COPY[error]).toBeTruthy()
  })

  it('reads receipts with the reader it is given, also after a restart', async () => {
    const draft = {
      description: 'Kopi',
      lines: [{ name: 'Kopi O', amountCents: 150 }],
      servicePercent: 0,
      gstPercent: 0,
    }
    const reader = vi.fn(async () => ({ ok: true as const, value: draft }))
    const store = renderHook(() => useMoneyStore(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MoneyStore start="sample" today={today} reader={reader}>
          {children}
        </MoneyStore>
      ),
    }).result
    await waitFor(() => expect(store.current).toBeTruthy())
    const photo = { mimeType: 'image/jpeg' as const, base64: 'abcd' }
    let read = await act(() => store.current.run((app) => app.readReceipt(photo)))
    expect(read).toEqual({ ok: true, value: draft })
    act(() => store.current.restart('empty'))
    read = await act(() => store.current.run((app) => app.readReceipt(photo)))
    expect(read).toEqual({ ok: true, value: draft })
    expect(reader).toHaveBeenCalledTimes(2)
    expect(reader).toHaveBeenCalledWith(photo)
  })
})

describe('MoneyStore on the database', () => {
  /** Server actions that behave like the real ones, on an in-browser container. */
  const actionsOn = (app = createMockMoneyContainer('empty', today)) => {
    // The container's readReceipt rides along unused: receipts are read in the browser.
    const actions: MoneyServerActions = {
      ...app,
      addStarterCategories: vi.fn(app.addStarterCategories),
      getOverview: vi.fn(({ month, today: sent }) =>
        app.getOverview({ month, today: fromLocalDateTime(sent) ?? today }),
      ),
    }
    return actions
  }

  const renderOn = (actions: MoneyServerActions) =>
    renderHook(() => useMoneyStore(), {
      wrapper: ({ children }) => (
        <MoneyStore start="sample" today={today} actions={actions}>
          {children}
        </MoneyStore>
      ),
    })

  it('shows the newest when small categories it did not know of are in the way', async () => {
    const actions = actionsOn()
    const hook = renderOn(actions)
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    const reads = vi.mocked(actions.getOverview).mock.calls.length
    await act(async () => {
      await hook.result.current.run(async () => ({ ok: false, error: 'has-small-categories' }))
    })
    expect(vi.mocked(actions.getOverview).mock.calls.length).toBeGreaterThan(reads)
  })

  it('shows the newest when the other person changed something meanwhile', async () => {
    const app = createMockMoneyContainer('sample', today)
    const actions = actionsOn(app)
    const hook = renderOn(actions)
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    const robin = {
      friendId: 'mock-friend-robin',
      memberId: 'mock-me',
      paidOn: '2026-12-20',
      balanceCents: 7000,
      settles: [],
    }
    // Ash records $15 on another phone; this screen still says $70 is left.
    await app.recordFriendPayment({ ...robin, id: 'theirs', amountCents: 1500 })
    const result = await act(() =>
      hook.result.current.run((run) =>
        run.recordFriendPayment({ ...robin, id: 'mine', amountCents: 2000 }),
      ),
    )
    expect(result).toEqual({ ok: false, error: 'changed-meanwhile' })
    expect(hook.result.current.data.friends.accounts).toContainEqual(
      expect.objectContaining({ netCents: 5500 }),
    )
  })

  it('adds starter categories first, then loads, and is not sample data', async () => {
    const actions = actionsOn()
    const hook = renderOn(actions)
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    expect(actions.addStarterCategories).toHaveBeenCalledTimes(1)
    expect(actions.getOverview).toHaveBeenCalledWith({
      month: '2026-12',
      today: '2026-12-20T12:00:00',
    })
    expect(hook.result.current.isSample).toBe(false)
    expect(hook.result.current.data.mineCategories.length).toBeGreaterThan(0)
  })

  it('starts ready with initial data and makes no load call', async () => {
    const actions = actionsOn()
    const overview = await createMockMoneyContainer('sample', today).getOverview({
      month: '2026-12',
      today,
    })
    const hook = renderHook(() => useMoneyStore(), {
      wrapper: ({ children }) => (
        <MoneyStore
          start="sample"
          actions={actions}
          initial={{ overview, today: '2026-12-20T23:30:00' }}
        >
          {children}
        </MoneyStore>
      ),
    })
    expect(hook.result.current.data).toBe(overview)
    expect(hook.result.current.month).toBe('2026-12')
    // The phone's day as the server read it, not the browser's clock.
    expect(hook.result.current.today).toEqual(new Date(2026, 11, 20, 23, 30))
    await act(async () => {})
    expect(actions.addStarterCategories).not.toHaveBeenCalled()
    expect(actions.getOverview).not.toHaveBeenCalled()
  })

  it('shows the category of a bill that is sorted while you are away', async () => {
    const actions = actionsOn()
    const overview = await actions.getOverview({ month: '2026-12', today: '2026-12-20T12:00:00' })
    const withBill = (bill: SharedExpense) => ({
      ...overview,
      us: { ...overview.us, expenses: [bill] },
    })
    vi.mocked(actions.getOverview).mockResolvedValue(
      withBill(testBill('Ippudo', { categoryId: 'ramen', sortedBy: 'auto' })),
    )
    const initial = {
      overview: withBill(testBill('Ippudo', { isToSort: true })),
      today: '2026-12-20T12:00:00',
    }
    const hook = renderHook(() => useMoneyStore(), {
      wrapper: ({ children }) => (
        <MoneyStore start="sample" actions={actions} initial={initial}>
          {children}
        </MoneyStore>
      ),
    })
    expect(hook.result.current.data.us.expenses[0]?.categoryId).toBeNull()
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(hook.result.current.data.us.expenses[0]?.categoryId).toBe('ramen'))
  })

  it('loads another month, and the first one again, from the browser after starting ready', async () => {
    const actions = actionsOn()
    const overview = await actions.getOverview({ month: '2026-12', today: '2026-12-20T12:00:00' })
    vi.mocked(actions.getOverview).mockClear()
    const hook = renderHook(() => useMoneyStore(), {
      wrapper: ({ children }) => (
        <MoneyStore
          start="sample"
          actions={actions}
          initial={{ overview, today: '2026-12-20T12:00:00' }}
        >
          {children}
        </MoneyStore>
      ),
    })
    act(() => hook.result.current.setMonth('2026-11'))
    await waitFor(() => expect(hook.result.current.data.month).toBe('2026-11'))
    act(() => hook.result.current.setMonth('2026-12'))
    await waitFor(() => expect(hook.result.current.data.month).toBe('2026-12'))
    expect(actions.getOverview).toHaveBeenCalledTimes(2)
    expect(actions.addStarterCategories).not.toHaveBeenCalled()
  })

  it('loads from the browser when initial is null', async () => {
    const actions = actionsOn()
    const hook = renderHook(() => useMoneyStore(), {
      wrapper: ({ children }) => (
        <MoneyStore start="sample" today={today} actions={actions} initial={null}>
          {children}
        </MoneyStore>
      ),
    })
    expect(hook.result.current).toBeNull()
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    expect(actions.addStarterCategories).toHaveBeenCalledTimes(1)
    expect(actions.getOverview).toHaveBeenCalledTimes(1)
  })

  it('never wipes real data when asked to restart', async () => {
    const actions = actionsOn()
    const hook = renderOn(actions)
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    act(() => hook.result.current.restart('empty'))
    expect(actions.addStarterCategories).toHaveBeenCalledTimes(1)
  })

  describe('left open past midnight', () => {
    const showNextMonth = () => {
      vi.setSystemTime(new Date(2027, 0, 1, 8))
      act(() => document.dispatchEvent(new Event('visibilitychange')))
    }

    const renderFromServer = async () => {
      const actions = actionsOn()
      const overview = await actions.getOverview({ month: '2026-12', today: '2026-12-31T23:30:00' })
      vi.mocked(actions.getOverview).mockClear()
      vi.setSystemTime(new Date(2026, 11, 31, 23, 30))
      const hook = renderHook(() => useMoneyStore(), {
        wrapper: ({ children }) => (
          <MoneyStore
            start="sample"
            actions={actions}
            initial={{ overview, today: '2026-12-31T23:30:00' }}
          >
            {children}
          </MoneyStore>
        ),
      })
      return { actions, hook }
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('moves on to the new day and month, and reads them', async () => {
      const { actions, hook } = await renderFromServer()
      showNextMonth()
      expect(hook.result.current.thisMonth).toBe('2027-01')
      expect(hook.result.current.month).toBe('2027-01')
      await waitFor(() => expect(hook.result.current.data.month).toBe('2027-01'))
      expect(actions.getOverview).toHaveBeenCalledWith({
        month: '2027-01',
        today: '2027-01-01T08:00:00',
      })
    })

    it('stays on a past month you were looking at', async () => {
      const { hook } = await renderFromServer()
      act(() => hook.result.current.setMonth('2026-11'))
      await waitFor(() => expect(hook.result.current.data.month).toBe('2026-11'))
      showNextMonth()
      expect(hook.result.current.month).toBe('2026-11')
      expect(hook.result.current.thisMonth).toBe('2027-01')
    })
  })

  it('says it could not load, and tries again on request', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const actions = actionsOn()
    vi.mocked(actions.getOverview).mockRejectedValueOnce(new Error('offline'))
    render(
      <MoneyStore start="sample" today={today} actions={actions}>
        <p>Loaded</p>
      </MoneyStore>,
    )
    const retry = await screen.findByRole('button', { name: /try again/i })
    expect(screen.getByText(/could not load/)).toBeInTheDocument()
    act(() => retry.click())
    expect(await screen.findByText('Loaded')).toBeInTheDocument()
  })

  it('says the save failed when the server could not be reached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const actions = actionsOn()
    const hook = renderOn(actions)
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    let result: unknown
    await act(async () => {
      result = await hook.result.current.run(async () => {
        throw new Error('network')
      })
    })
    expect(result).toEqual({ ok: false, error: 'save-failed' })
    expect(toast.error).toHaveBeenCalledWith(ERROR_COPY['save-failed'])
  })

  it('only reads when asked to: nothing is refreshed, and the screen says what went wrong', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const actions = actionsOn()
    const hook = renderOn(actions)
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    const reads = vi.mocked(actions.getOverview).mock.calls.length
    let results: unknown[] = []
    await act(async () => {
      const { run } = hook.result.current
      const read = { isReading: true }
      results = [
        await run(async () => ({ ok: true, value: 1 }), undefined, read),
        await run(async () => ({ ok: false, error: 'not-found' }), undefined, read),
        await run(async () => Promise.reject(new Error('network')), undefined, read),
      ]
    })
    expect(results).toEqual([
      { ok: true, value: 1 },
      { ok: false, error: 'not-found' },
      { ok: false, error: 'save-failed' },
    ])
    expect(toast.error).not.toHaveBeenCalled()
    expect(actions.getOverview).toHaveBeenCalledTimes(reads)
  })

  it('says receipt reading is not set up when no reader is given', async () => {
    const hook = renderOn(actionsOn())
    await waitFor(() => expect(hook.result.current).toBeTruthy())
    let result: unknown
    await act(async () => {
      result = await hook.result.current.run((app) =>
        app.readReceipt({ mimeType: 'image/jpeg', base64: 'abcd' }),
      )
    })
    expect(result).toMatchObject({ ok: false })
  })
})

describe('refusedLine', () => {
  const draft = { description: 'Taxi', spentOn: '2026-11-30' } as SharedExpenseDraft

  it('says where to find the bill, and why it was not saved', () => {
    expect(refusedLine(draft, 'save-failed', today)).toBe(
      '“Taxi” is not saved. Open it in Record, November, to try again.',
    )
    expect(refusedLine(draft, 'changed-meanwhile', today)).toBe(
      'You both changed “Taxi”. Open it in Record, November, to choose.',
    )
    expect(refusedLine(draft, 'not-found', today)).toBe(
      '“Taxi” was deleted, so your change to it was not saved.',
    )
  })
})
