import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarBadges } from './calendar-badges.component'

const now = new Date(2026, 7, 10, 12)

const renderBadges = () =>
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarBadges />
    </CalendarTestStore>,
  )

describe('CalendarBadges', () => {
  it('shows the people first and the shared badge last', () => {
    renderBadges()
    const names = screen
      .getAllByRole('button', { name: /^Edit badge/ })
      .map((button) => button.textContent)
    expect(names).toEqual(['ash', 'deon', 'us'])
  })

  it('renames a badge and changes its colour', async () => {
    const user = userEvent.setup()
    renderBadges()

    await user.click(screen.getByRole('button', { name: 'Edit badge us' }))
    const name = screen.getByLabelText('Name')
    await user.clear(name)
    await user.type(name, 'both')
    fireEvent.change(screen.getByLabelText('Colour'), { target: { value: '#123456' } })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const renamed = screen.getByRole('button', { name: 'Edit badge both' })
    expect(renamed).toHaveStyle({ color: '#123456' })
  })

  it('refuses an empty name and says why', async () => {
    const user = userEvent.setup()
    renderBadges()

    await user.click(screen.getByRole('button', { name: 'Edit badge deon' }))
    await user.clear(screen.getByLabelText('Name'))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
