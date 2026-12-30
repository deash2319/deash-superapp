import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { badgeTint, CalendarEventCard } from './calendar-event-card.component'

const data = createCalendarMocks(new Date(2026, 7, 10, 12))

it('says what, when and for whom, and opens from itself', () => {
  const [event] = data.events
  if (!event) throw new Error('The sample calendar is empty')
  const badge = data.badges.find(({ id }) => id === event.badgeId)
  const onOpen = vi.fn()
  render(<CalendarEventCard event={event} time="7pm–9pm" badge={badge} onOpen={onOpen} />)
  const card = screen.getByRole('button', { name: 'dinner date, 7pm–9pm, for us' })
  fireEvent.click(card)
  expect(onOpen).toHaveBeenCalledWith(card)
})

it('lets a badge’s colour down, or grey where the badge is gone', () => {
  expect(badgeTint({ colour: '#5B5FEF' })).toContain('#5B5FEF')
  expect(badgeTint(undefined)).toContain('var(--muted-foreground)')
})
