import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import type { LaptopLayout } from '../../domain/calendar.constants'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarIsWide } from './use-calendar-is-wide.hook'

afterEach(() => vi.unstubAllGlobals())

const now = new Date(2026, 7, 10, 12)

const isWide = (laptopLayout: LaptopLayout) => {
  const data = createCalendarMocks(now)
  const viewSettings = { ...data.viewSettings, laptopLayout }
  return renderHook(useCalendarIsWide, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={{ ...data, viewSettings }} now={now}>
        {children}
      </CalendarTestStore>
    ),
  }).result
}

it('is off on a phone, whatever was picked for a laptop', () => {
  expect(isWide('wide').current).toBe(false)
})

it('is on in a wide window, until it is made narrow', () => {
  const window = stubDesktopWindow()
  const result = isWide('wide')
  expect(result.current).toBe(true)
  act(() => window.resize(false))
  expect(result.current).toBe(false)
})

it('stays off for someone who keeps the phone view on their laptop', () => {
  stubDesktopWindow()
  expect(isWide('phone').current).toBe(false)
})
