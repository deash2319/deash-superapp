import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BILL_QUEUE_KEY, readBillQueue } from '../../domain/money-bill-queue.entity'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'
import type { MoneyContainer, SharedExpenseDraft } from '../../server/money.container'
import { MAX_TRIES, RETRY_MS, useBillQueue } from './use-money-bill-queue.hook'

type Save = MoneyContainer['saveSharedExpense']
type Answer = Awaited<ReturnType<Save>>

const ME = 'me'
const bill = (id: string, overrides: Partial<SharedExpenseDraft> = {}): SharedExpenseDraft => ({
  id,
  isNew: true,
  spentOn: '2026-12-10',
  description: `Bill ${id}`,
  amountCents: 1000,
  categoryId: null,
  paidBy: ME,
  splitMode: 'percent',
  customCents: 0,
  percentSplit: { personId: ME, percent: 50 },
  note: null,
  ...overrides,
})

const ok: Answer = { ok: true, value: {} as SharedExpense }
const noSignal = () => Promise.reject(new TypeError('Failed to fetch'))

const fakeApp = () => {
  const app = {
    saveSharedExpense: vi.fn<Save>(async () => ok),
    deleteSharedExpense: vi.fn<MoneyContainer['deleteSharedExpense']>(async () => ({
      ok: true,
      value: null,
    })),
  }
  return app as typeof app & MoneyContainer
}

const setup = (app = fakeApp(), userId: string | null = ME) => {
  const onSaved = vi.fn(async () => true)
  const onRefused = vi.fn()
  const hook = renderHook(
    (props: { userId: string | null }) =>
      useBillQueue(app, { userId: props.userId, onSaved, onRefused }),
    { initialProps: { userId } },
  )
  const states = () =>
    hook.result.current.queue.map(({ draft, state }) => [draft.id, state] as const)
  return { app, onSaved, onRefused, hook, states }
}

const kept = (userId = ME) =>
  readBillQueue(localStorage.getItem(BILL_QUEUE_KEY(userId))).map(({ draft }) => draft)

const keep = (...drafts: SharedExpenseDraft[]) =>
  localStorage.setItem(
    BILL_QUEUE_KEY(ME),
    JSON.stringify(
      drafts.map((draft) => ({ draft, queuedAt: '2026-12-10T08:00:00.000Z', state: 'saving' })),
    ),
  )

/** A save whose answer the test gives by hand. */
const held = () => {
  let answer: (value: Answer) => void = () => {}
  let fail: (reason: unknown) => void = () => {}
  const save = () =>
    new Promise<Answer>((resolve, reject) => {
      answer = resolve
      fail = reject
    })
  return { save, answer: (value: Answer = ok) => answer(value), fail: (why: unknown) => fail(why) }
}

const comeOnline = () => window.dispatchEvent(new Event('online'))

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useBillQueue', () => {
  it('shows the bill before the server answers', async () => {
    const app = fakeApp()
    const first = held()
    app.saveSharedExpense.mockImplementationOnce(first.save)
    const { hook, onSaved, states } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    expect(states()).toEqual([['a', 'saving']])
    expect(kept()).toEqual([bill('a')])
    expect(onSaved).not.toHaveBeenCalled()
    await act(async () => first.answer())
    await waitFor(() => expect(states()).toEqual([]))
    expect(app.saveSharedExpense).toHaveBeenCalledExactlyOnceWith(bill('a'), ME)
    expect(localStorage.getItem(BILL_QUEUE_KEY(ME))).toBeNull()
  })

  it('stays on screen as saved until the fresh data is there', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { hook, onSaved, states } = setup()
    onSaved.mockResolvedValueOnce(false)
    act(() => hook.result.current.saveBill(bill('a')))
    await waitFor(() => expect(states()).toEqual([['a', 'saved']]))
    expect(kept()).toEqual([])
    await act(() => vi.advanceTimersByTimeAsync(RETRY_MS))
    await waitFor(() => expect(states()).toEqual([]))
    expect(onSaved).toHaveBeenCalledTimes(2)
  })

  it('sends one at a time, in order', async () => {
    const app = fakeApp()
    const first = held()
    app.saveSharedExpense.mockImplementationOnce(first.save)
    const { hook, onSaved, states } = setup(app)
    act(() => {
      hook.result.current.saveBill(bill('a'))
      hook.result.current.saveBill(bill('b'))
    })
    expect(app.saveSharedExpense).toHaveBeenCalledTimes(1)
    await act(async () => first.answer())
    await waitFor(() => expect(states()).toEqual([]))
    expect(app.saveSharedExpense.mock.calls.map(([draft]) => draft.id)).toEqual(['a', 'b'])
    expect(onSaved).toHaveBeenCalledOnce()
  })

  it('keeps it across a reload', async () => {
    const offline = fakeApp()
    offline.saveSharedExpense.mockImplementation(noSignal)
    const before = setup(offline)
    act(() => before.hook.result.current.saveBill(bill('a')))
    await waitFor(() => expect(before.states()).toEqual([['a', 'waiting']]))
    before.hook.unmount()
    const after = setup()
    expect(after.states()).toEqual([['a', 'waiting']])
    await waitFor(() => expect(after.states()).toEqual([]))
    expect(after.app.saveSharedExpense).toHaveBeenCalledExactlyOnceWith(bill('a'), ME)
  })

  it('sends it when back online', async () => {
    const app = fakeApp()
    app.saveSharedExpense.mockImplementationOnce(noSignal)
    const { hook, states } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    await waitFor(() => expect(states()).toEqual([['a', 'waiting']]))
    act(() => void comeOnline())
    await waitFor(() => expect(states()).toEqual([]))
  })

  it('tries again by itself every few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const app = fakeApp()
    app.saveSharedExpense.mockImplementationOnce(noSignal).mockImplementationOnce(noSignal)
    const { hook, states } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    await waitFor(() => expect(states()).toEqual([['a', 'waiting']]))
    await act(() => vi.advanceTimersByTimeAsync(RETRY_MS))
    expect(app.saveSharedExpense).toHaveBeenCalledTimes(2)
    await act(() => vi.advanceTimersByTimeAsync(RETRY_MS))
    await waitFor(() => expect(states()).toEqual([]))
  })

  it('marks it refused after three server failures and sends the next', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const app = fakeApp()
    app.saveSharedExpense.mockImplementation(async ({ id }) => {
      if (id === 'bad') throw new Error('server error')
      return ok
    })
    const { hook, onRefused, states } = setup(app)
    act(() => {
      hook.result.current.saveBill(bill('bad'))
      hook.result.current.saveBill(bill('b'))
    })
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(app.saveSharedExpense).toHaveBeenCalledTimes(1)
    for (let tries = 1; tries < MAX_TRIES; tries += 1) {
      await act(() => vi.advanceTimersByTimeAsync(RETRY_MS))
    }
    await waitFor(() => expect(states()).toEqual([['bad', 'refused']]))
    expect(app.saveSharedExpense.mock.calls.map(([draft]) => draft.id)).toEqual([
      'bad',
      'bad',
      'bad',
      'b',
    ])
    expect(onRefused).toHaveBeenCalledExactlyOnceWith(bill('bad'), 'save-failed')
    // It is not sent over and over by itself, but again when asked.
    await act(() => vi.advanceTimersByTimeAsync(RETRY_MS * 5))
    expect(app.saveSharedExpense).toHaveBeenCalledTimes(4)
    app.saveSharedExpense.mockImplementation(async () => ok)
    act(() => hook.result.current.retryBill('bad'))
    await waitFor(() => expect(states()).toEqual([]))
  })

  it('marks what the use case refuses at once, and keeps what was typed', async () => {
    const app = fakeApp()
    app.saveSharedExpense.mockResolvedValueOnce({ ok: false, error: 'invalid-input' })
    const { hook, onRefused, states } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    await waitFor(() => expect(states()).toEqual([['a', 'refused']]))
    expect(kept()).toEqual([bill('a')])
    expect(onRefused).toHaveBeenCalledExactlyOnceWith(bill('a'), 'invalid-input')
    act(() => hook.result.current.saveBill(bill('a', { isNew: false, amountCents: 2000 })))
    await waitFor(() => expect(states()).toEqual([]))
    expect(app.saveSharedExpense).toHaveBeenLastCalledWith(bill('a', { amountCents: 2000 }), ME)
  })

  it('keeps the newer edit made while sending', async () => {
    const app = fakeApp()
    const first = held()
    app.saveSharedExpense.mockImplementationOnce(first.save)
    const { hook, states } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    act(() => hook.result.current.saveBill(bill('a', { isNew: false, amountCents: 2000 })))
    await act(async () => first.answer())
    await waitFor(() => expect(states()).toEqual([]))
    expect(app.saveSharedExpense.mock.calls.map(([draft]) => draft.amountCents)).toEqual([
      1000, 2000,
    ])
  })

  it('two hooks on one storage send both bills and lose neither', async () => {
    const offline = fakeApp()
    offline.saveSharedExpense.mockImplementation(noSignal)
    const one = setup(offline)
    const two = setup(offline)
    act(() => one.hook.result.current.saveBill(bill('a')))
    act(() => two.hook.result.current.saveBill(bill('b')))
    await waitFor(() => expect(two.states()).toHaveLength(2))
    expect(kept().map(({ id }) => id)).toEqual(['a', 'b'])
    const sent = new Map<string, SharedExpenseDraft>()
    offline.saveSharedExpense.mockImplementation(async (draft) => {
      sent.set(draft.id, draft)
      return ok
    })
    act(() => void comeOnline())
    await waitFor(() => expect(one.states()).toEqual([]))
    await waitFor(() => expect(two.states()).toEqual([]))
    expect([...sent.keys()].sort()).toEqual(['a', 'b'])
    expect(kept()).toEqual([])
  })

  it('never takes away an edit another tab made while this one was sending', async () => {
    const app = fakeApp()
    const first = held()
    app.saveSharedExpense.mockImplementationOnce(first.save)
    const { hook, states } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    keep(bill('a', { amountCents: 7000 }))
    await act(async () => first.answer())
    await waitFor(() => expect(states()).toEqual([]))
    expect(app.saveSharedExpense.mock.calls.map(([draft]) => draft.amountCents)).toEqual([
      1000, 7000,
    ])
  })

  it('shows what another tab queued, and reads the data once that tab has saved it', async () => {
    const app = fakeApp()
    const { onSaved, states } = setup(app)
    const key = BILL_QUEUE_KEY(ME)
    keep(bill('other'))
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key })))
    expect(states()).toEqual([['other', 'saving']])
    localStorage.removeItem(key)
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key })))
    await waitFor(() => expect(states()).toEqual([]))
    expect(onSaved).toHaveBeenCalled()
  })

  it('never sends another person’s queue', async () => {
    keep(bill('mine'))
    const { app, hook, states } = setup(fakeApp(), 'partner')
    await act(async () => {})
    expect(states()).toEqual([])
    expect(app.saveSharedExpense).not.toHaveBeenCalled()
    hook.rerender({ userId: ME })
    await waitFor(() => expect(app.saveSharedExpense).toHaveBeenCalledOnce())
    expect(app.saveSharedExpense).toHaveBeenCalledWith(bill('mine'), ME)
  })

  it('does nothing until it knows who is signed in', async () => {
    keep(bill('mine'))
    const { app, hook, states } = setup(fakeApp(), null)
    act(() => hook.result.current.saveBill(bill('a')))
    await act(async () => {})
    expect(states()).toEqual([])
    expect(app.saveSharedExpense).not.toHaveBeenCalled()
    expect(kept()).toEqual([bill('mine')])
  })

  it('waits when signed out, then sends', async () => {
    const app = fakeApp()
    app.saveSharedExpense.mockResolvedValueOnce({ ok: false, error: 'signed-out' })
    const { hook, states, onRefused } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    await waitFor(() => expect(states()).toEqual([['a', 'waiting']]))
    expect(hook.result.current.needsSignIn).toBe(true)
    expect(onRefused).not.toHaveBeenCalled()
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(states()).toEqual([]))
    expect(hook.result.current.needsSignIn).toBe(false)
  })

  it('discard removes only that bill', async () => {
    const app = fakeApp()
    app.saveSharedExpense.mockImplementation(noSignal)
    const { hook, states } = setup(app)
    act(() => {
      hook.result.current.saveBill(bill('a'))
      hook.result.current.saveBill(bill('b'))
    })
    await waitFor(() => expect(states()).toHaveLength(2))
    act(() => hook.result.current.discardBill('a'))
    expect(states().map(([id]) => id)).toEqual(['b'])
    expect(kept().map(({ id }) => id)).toEqual(['b'])
    expect(app.deleteSharedExpense).not.toHaveBeenCalled()
  })

  it('a new bill discarded while it is being sent is deleted once it lands', async () => {
    const app = fakeApp()
    const first = held()
    app.saveSharedExpense.mockImplementationOnce(first.save)
    const { hook, states, onSaved } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    act(() => hook.result.current.discardBill('a'))
    expect(states()).toEqual([])
    await act(async () => first.answer())
    await waitFor(() => expect(app.deleteSharedExpense).toHaveBeenCalledWith('a'))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(states()).toEqual([])
  })

  it('lasts for the visit when storage cannot be used', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    const app = fakeApp()
    app.saveSharedExpense.mockImplementationOnce(noSignal)
    const { hook, states } = setup(app)
    act(() => hook.result.current.saveBill(bill('a')))
    await waitFor(() => expect(states()).toEqual([['a', 'waiting']]))
    act(() => hook.result.current.saveBill(bill('b')))
    await waitFor(() => expect(states()).toEqual([]))
    expect(app.saveSharedExpense.mock.calls.map(([draft]) => draft.id)).toEqual(['a', 'a', 'b'])
  })
})
