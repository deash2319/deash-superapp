import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CalendarViewSwitch } from './calendar-view-switch.component'

it('links to the same addresses as the phone’s bar and marks the open view', () => {
  render(<CalendarViewSwitch current="month" />)
  const links = screen.getAllByRole('link')
  expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['List', '/calendar'],
    ['Week', '/calendar/week'],
    ['Month', '/calendar/month'],
  ])
  expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Month')
})
