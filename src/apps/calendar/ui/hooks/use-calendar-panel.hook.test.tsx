import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarPanel } from './use-calendar-panel.hook'
import { useCalendarStore } from './use-calendar-store.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))

const now = new Date(2026, 7, 10, 12)
const mocks = createCalendarMocks(now)
const tapped = (id: string) => {
  const event = mocks.events.find((item) => item.id === id)
  if (!event) throw new Error(`The sample calendar has no ${id}`)
  return { event, day: event.startsAt }
}

const renderPanel = () =>
  renderHook(() => ({ panel: useCalendarPanel(), store: useCalendarStore() }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={mocks} now={now}>
        {children}
      </CalendarTestStore>
    ),
  }).result

it('opens an event, and gives the focus back to what opened it', () => {
  const row = document.createElement('button')
  document.body.append(row)
  const result = renderPanel()
  act(() => result.current.panel.onOpen(tapped('mock-dinner'), row))
  expect(result.current.panel.editor.title).toBe('dinner date')
  act(() => result.current.panel.editor.leave('close'))
  expect(result.current.panel.editor.event).toBeNull()
  expect(row).toHaveFocus()
  row.remove()
})

it('deletes a one-off at once and asks about a repeat', () => {
  const result = renderPanel()
  const has = (id: string) => result.current.store.data.events.some((event) => event.id === id)
  act(() => result.current.panel.onDelete(tapped('mock-dinner')))
  expect(has('mock-dinner')).toBe(false)
  act(() => result.current.panel.onDelete(tapped('mock-gym')))
  expect(has('mock-gym')).toBe(true)
  expect(result.current.panel.asked?.event.id).toBe('mock-gym')
  act(() => result.current.panel.stopAsking())
  expect(result.current.panel.asked).toBeNull()
})
