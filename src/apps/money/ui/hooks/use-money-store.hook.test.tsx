import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { MoneyStore } from '../components/money-store.component'
import { useMoneyNames, useMoneyStore } from './use-money-store.hook'

const today = new Date(2026, 11, 20, 12)
const wrapper = ({ children }: { children: ReactNode }) => (
  <MoneyStore start="sample" today={today}>
    {children}
  </MoneyStore>
)

describe('useMoneyStore', () => {
  it('needs the store around it', () => {
    expect(() => renderHook(() => useMoneyStore())).toThrow('useMoneyStore needs <MoneyStore>')
  })

  it('gives the month on screen and the data for it', async () => {
    const { result } = renderHook(() => useMoneyStore(), { wrapper })
    await waitFor(() => expect(result.current).toBeTruthy())
    expect(result.current.month).toBe('2026-12')
    expect(result.current.thisMonth).toBe('2026-12')
    expect(result.current.data.people.me.name).toBe('Deon')
  })
})

describe('useMoneyNames', () => {
  it('calls the signed-in person "You" and the partner by name', async () => {
    const { result } = renderHook(() => useMoneyNames(), { wrapper })
    await waitFor(() => expect(result.current).toBeTruthy())
    expect(result.current.nameOf('mock-me')).toBe('You')
    expect(result.current.nameOf('mock-partner')).toBe('Ash')
    expect(result.current.nameOf('stranger')).toBe('Someone else')
  })
})
