import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createEmptyCalendar } from '../../server/calendar.container'
import { CalendarStoreContext } from './use-calendar-store.hook'
import { useCalendarTimeZone } from './use-calendar-time-zone.hook'

vi.mock('../../server/calendar-data.actions', () => ({ saveTimeZoneAction: vi.fn() }))

const save = vi.fn()
beforeEach(() => {
  localStorage.clear()
  save.mockReset().mockResolvedValue({ ok: true, value: null })
})

const open = async (zone: string, sample?: { restart: () => void }) => {
  const store = {
    data: createEmptyCalendar(),
    dispatch: vi.fn(),
    save: vi.fn(),
    now: new Date(),
    sample,
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <CalendarStoreContext.Provider value={store}>{children}</CalendarStoreContext.Provider>
  )
  const timeZone = () => zone
  renderHook(() => useCalendarTimeZone(save, timeZone), { wrapper })
  // The save answers in the background.
  await new Promise((resolve) => setTimeout(resolve))
}

it('saves the time zone once, and again after a trip', async () => {
  await open('Asia/Singapore')
  await open('Asia/Singapore')
  expect(save.mock.calls).toEqual([['Asia/Singapore']])
  await open('Europe/London')
  expect(save).toHaveBeenLastCalledWith('Europe/London')
  expect(save).toHaveBeenCalledTimes(2)
})

it('tries again at the next opening when it did not save', async () => {
  save.mockRejectedValueOnce(new Error('offline'))
  save.mockResolvedValueOnce({ ok: false, error: 'signed-out' })
  await open('Europe/London')
  await open('Europe/London')
  await open('Europe/London')
  await open('Europe/London')
  expect(save).toHaveBeenCalledTimes(3)
})

it('saves nothing for sample data', async () => {
  await open('Europe/London', { restart: vi.fn() })
  expect(save).not.toHaveBeenCalled()
})
