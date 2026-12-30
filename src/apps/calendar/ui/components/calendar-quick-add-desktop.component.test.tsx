import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { interpretQuickTextAction } from '../../server/calendar.actions'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarQuickAdd } from '../hooks/use-calendar-quick-add.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarQuickAddDesktop } from './calendar-quick-add-desktop.component'

vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))
vi.mock('../../server/calendar.actions', () => ({ interpretQuickTextAction: vi.fn() }))

beforeEach(() => vi.clearAllMocks())

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const Box = () => {
  const { data } = useCalendarStore()
  const added = data.events.find((event) => !event.id.startsWith('mock-'))
  return (
    <>
      <CalendarQuickAddDesktop quickAdd={useCalendarQuickAdd()} help="Say all day for one day." />
      <output aria-label="added">
        {added ? `${added.title}|${added.badgeId}|${added.startsAt.getHours()}` : ''}
      </output>
    </>
  )
}

const renderBox = () =>
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <Box />
    </CalendarTestStore>,
  )

const box = () => screen.getByLabelText('Add or cancel an event')

describe('CalendarQuickAddDesktop', () => {
  it('previews a line and adds it to the badge picked', async () => {
    const user = userEvent.setup()
    renderBox()
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'add to us' }))
    await user.type(box(), 'picnic wednesday 11am')
    expect(screen.getByText('picnic · Wed 11am · us')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByLabelText('added')).toHaveTextContent('picnic|badge-us|11')
    expect(box()).toHaveValue('')
  })

  it('helps in the box until something is typed', async () => {
    const user = userEvent.setup()
    renderBox()
    await user.click(box())
    expect(screen.getByText('Say all day for one day.')).toBeInTheDocument()
    await user.type(box(), 'p')
    expect(screen.queryByText('Say all day for one day.')).not.toBeInTheDocument()
  })

  it('asks am or pm under the box, not in a sheet', async () => {
    const user = userEvent.setup()
    renderBox()
    await user.type(box(), 'call mum thursday 9{Enter}')
    const question = screen.getByRole('region', { name: 'Just to confirm' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(within(question).getByRole('radio', { name: 'pm' }))
    fireEvent.click(within(question).getByRole('button', { name: 'Add' }))
    expect(screen.getByLabelText('added')).toHaveTextContent('call mum|badge-deon|21')
  })

  it('shows what the AI made of a line before anything changes', async () => {
    vi.mocked(interpretQuickTextAction).mockResolvedValue({
      ok: true,
      value: { kind: 'unclear', message: 'Which dinner?' },
    } as never)
    const user = userEvent.setup()
    renderBox()
    await user.type(box(), 'move dinner{Enter}')
    const card = await screen.findByRole('region', { name: 'Check before anything changes' })
    expect(card).toHaveTextContent('Which dinner?')
    await user.click(within(card).getByRole('button', { name: 'Close' }))
    expect(card).not.toBeInTheDocument()
  })
})
