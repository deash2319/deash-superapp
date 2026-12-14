import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { parseQuickAdd } from '../../domain/calendar-quick-add.entity'
import { MOCK_BADGES } from '../../server/calendar.container'
import { CalendarAmPmSheet } from './calendar-ampm-sheet.component'

const now = new Date(2026, 7, 10, 12)

const pendingFor = (text: string) => {
  const parsed = parseQuickAdd(text, { now, selectedBadgeId: 'badge-us', badges: MOCK_BADGES })
  if (!parsed.timeGuess) throw new Error(`"${text}" has no am/pm guess`)
  return { ...parsed, timeGuess: parsed.timeGuess }
}

describe('CalendarAmPmSheet', () => {
  it('asks about one time and adds with the chosen half of the day', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <CalendarAmPmSheet
        pending={pendingFor('call mum fri 9')}
        colour="#C9A036"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByRole('dialog', { name: 'Just to confirm' })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: /^End time/ })).not.toBeInTheDocument()
    const time = screen.getByRole('radiogroup', { name: /^Time: 9/ })
    expect(time).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'pm' }))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(onConfirm).toHaveBeenCalledWith('pm', null)
  })

  it('asks about both ends of a range', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <CalendarAmPmSheet
        pending={pendingFor('workshop fri 10 to 2')}
        colour={undefined}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.getByRole('radiogroup', { name: /^Start time/ })).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: /^End time/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add' }))
    const [first, second] = onConfirm.mock.lastCall ?? []
    expect(first).toMatch(/^(am|pm)$/)
    expect(second).toMatch(/^(am|pm)$/)
  })

  it('cancels without adding', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <CalendarAmPmSheet
        pending={pendingFor('call mum fri 9')}
        colour={undefined}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
