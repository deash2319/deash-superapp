import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MoneyContainer, MoneyOverview } from '../../server/money.container'
import { useMoneyReads } from './use-money-reads.hook'

const overview = (month: string, balanceCents = 0) => ({ month, balanceCents }) as MoneyOverview
const today = new Date(2026, 11, 20)

const setup = () => {
  const answers: ((value: MoneyOverview) => void)[] = []
  const getOverview = vi.fn<MoneyContainer['getOverview']>(
    () => new Promise((resolve) => answers.push(resolve)),
  )
  const app = { getOverview } as unknown as MoneyContainer
  const show = vi.fn()
  const hook = renderHook(
    ({ month }) => useMoneyReads({ app, month, today, day: '2026-12-20', show }),
    { initialProps: { month: '2026-12' } },
  )
  return { answers, getOverview, show, hook }
}

afterEach(() => vi.restoreAllMocks())

describe('useMoneyReads', () => {
  it('reads the month on screen and shows it', async () => {
    const { answers, getOverview, show, hook } = setup()
    const reading = hook.result.current()
    expect(getOverview).toHaveBeenCalledWith({ month: '2026-12', today })
    answers[0]?.(overview('2026-12', 500))
    expect(await reading).toBe(true)
    expect(show).toHaveBeenCalledExactlyOnceWith(overview('2026-12', 500))
  })

  it('never puts an older read over a newer one', async () => {
    const { answers, show, hook } = setup()
    const older = hook.result.current()
    const newer = hook.result.current()
    answers[1]?.(overview('2026-12', 2))
    expect(await newer).toBe(true)
    answers[0]?.(overview('2026-12', 1))
    expect(await older).toBe(true)
    expect(show).toHaveBeenCalledExactlyOnceWith(overview('2026-12', 2))
  })

  it('does not show a month the person has left', async () => {
    const { answers, show, hook } = setup()
    const reading = hook.result.current()
    hook.rerender({ month: '2026-11' })
    answers[0]?.(overview('2026-12'))
    expect(await reading).toBe(true)
    expect(show).not.toHaveBeenCalled()
  })

  it('answers that it could not read', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { getOverview, show, hook } = setup()
    getOverview.mockRejectedValueOnce(new Error('offline'))
    expect(await hook.result.current()).toBe(false)
    expect(show).not.toHaveBeenCalled()
    expect(logged).toHaveBeenCalled()
  })
})
