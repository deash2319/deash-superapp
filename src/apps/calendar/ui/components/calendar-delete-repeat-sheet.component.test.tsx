import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarDeleteRepeatSheet } from './calendar-delete-repeat-sheet.component'

const toast = vi.hoisted(() => vi.fn())
vi.mock('@/lib/ui/toast', () => ({ toast }))

// Monday 10 August 2026, noon; the gym is on Mondays, with the 17th already taken out.
const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)
const gym = data.events.find((event) => event.id === 'mock-gym')
if (!gym) throw new Error('The sample calendar has no gym')

const Gym = () => {
  const { data: current } = useCalendarStore()
  const found = current.events.find((event) => event.id === 'mock-gym')
  return <output aria-label="gym">{found ? found.skippedDates.join(',') : 'gone'}</output>
}

const onClose = vi.fn()

const renderSheet = () => {
  render(
    <CalendarTestStore data={data} now={now}>
      <Gym />
      <CalendarDeleteRepeatSheet
        opened={{ event: gym, day: new Date(2026, 7, 24) }}
        onClose={onClose}
      />
    </CalendarTestStore>,
  )
  return within(screen.getByRole('dialog', { name: 'Delete gym?' }))
}

const kept = () => screen.getByLabelText('gym').textContent

const undo = () => {
  const options = toast.mock.lastCall?.[1] as { action: { onClick: () => void } }
  act(() => options.action.onClick())
}

describe('CalendarDeleteRepeatSheet', () => {
  beforeEach(() => {
    toast.mockClear()
    onClose.mockClear()
  })

  it('stays closed until a repeat is picked', () => {
    render(
      <CalendarTestStore data={data} now={now}>
        <CalendarDeleteRepeatSheet opened={null} onClose={onClose} />
      </CalendarTestStore>,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('takes out just the day it names, and Undo puts it back', async () => {
    const user = userEvent.setup()
    const sheet = renderSheet()
    await user.click(sheet.getByRole('button', { name: 'Just this one (Mon, Aug 24)' }))
    expect(kept()).toBe('2026-08-17,2026-08-24')
    expect(onClose).toHaveBeenCalledOnce()
    undo()
    expect(kept()).toBe('2026-08-17')
  })

  it('takes out the whole series, and Undo puts it back', async () => {
    const user = userEvent.setup()
    const sheet = renderSheet()
    await user.click(sheet.getByRole('button', { name: 'The whole series' }))
    expect(kept()).toBe('gone')
    expect(onClose).toHaveBeenCalledOnce()
    undo()
    expect(kept()).toBe('2026-08-17')
  })

  it('changes nothing on Cancel', async () => {
    const user = userEvent.setup()
    const sheet = renderSheet()
    await user.click(sheet.getByRole('button', { name: 'Cancel' }))
    expect(kept()).toBe('2026-08-17')
    expect(onClose).toHaveBeenCalledOnce()
    expect(toast).not.toHaveBeenCalled()
  })
})
