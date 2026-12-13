import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { MONEY_ERRORS } from '../../domain/money.constants'
import { createMockMoneyContainer } from '../../server/money.container'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { ERROR_COPY, MoneyStore } from './money-store.component'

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
