import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dateKey } from '../../domain/calendar-day.entity'
import type { IntentProposal } from '../../domain/calendar-intent.entity'
import { interpretQuickTextAction } from '../../server/calendar.actions'
import { toast } from '@/lib/ui/toast'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarQuickAdd } from './calendar-quick-add.component'

vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))
vi.mock('../../server/calendar.actions', () => ({ interpretQuickTextAction: vi.fn() }))

beforeEach(() => vi.clearAllMocks())

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const LastAdded = () => {
  const { data } = useCalendarStore()
  const added = data.events.find((event) => !event.id.startsWith('mock-'))
  return <output aria-label="added">{added ? `${added.title}|${added.badgeId}` : ''}</output>
}

const Event = ({ id }: { id: string }) => {
  const { data } = useCalendarStore()
  const found = data.events.find((event) => event.id === id)
  const text = found
    ? `${found.title}|${found.startsAt.toISOString()}|${found.skippedDates.join(',')}`
    : 'gone'
  return <output aria-label={id}>{text}</output>
}

const renderQuickAdd = () =>
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarQuickAdd />
      <LastAdded />
      <Event id="mock-dinner" />
      <Event id="mock-gym" />
    </CalendarTestStore>,
  )

describe('CalendarQuickAdd', () => {
  it('keeps Add off until there is something to add', () => {
    renderQuickAdd()
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
  })

  it('previews what it understood before adding', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'dinner wednesday 7pm')
    expect(screen.getByText(/^dinner · Wed 7pm · deon$/)).toBeInTheDocument()
  })

  it('starts on this person’s badge and adds to the one picked', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    expect(screen.getByRole('radio', { name: 'add to deon' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'add to us' }))
    await user.type(screen.getByLabelText('Add or cancel an event'), 'lunch wednesday 1pm{Enter}')

    expect(screen.getByLabelText('added')).toHaveTextContent('lunch|badge-us')
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('')
  })

  it('turns into a Remove button for "cancel …" and says what will go', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'cancel dentist')
    expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled()
    expect(screen.getByText(/^Will remove: dentist/)).toBeInTheDocument()
  })

  it('says every repeat goes when the event to cancel repeats', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'cancel gym')
    expect(screen.getByText('Will remove every repeat of gym (weekly)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.getByLabelText('mock-gym')).toHaveTextContent('gone')
  })
})

const answer = (fields: Partial<IntentProposal>): IntentProposal => ({
  kind: 'add',
  eventId: '',
  deleteScope: 'series',
  occurrenceDate: '',
  title: '',
  badgeName: '',
  date: '',
  endDate: '',
  startTime: '',
  endTime: '',
  isAllDay: false,
  dayPeriod: 'none',
  recurrence: 'none',
  matchingEventIds: [],
  message: '',
  ...fields,
})

const reply = (fields: Partial<IntentProposal>) =>
  vi.mocked(interpretQuickTextAction).mockResolvedValue({ ok: true, value: answer(fields) })

const typeLine = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
  await user.type(screen.getByLabelText('Add or cancel an event'), text)
}

describe('CalendarQuickAdd with smart add', () => {
  it('sends a line the rules cannot read to the AI, then asks before adding', async () => {
    const user = userEvent.setup()
    reply({ title: 'dinner with the team', date: '2026-08-13', startTime: '19:00' })
    renderQuickAdd()
    await typeLine(user, 'dinner with the team')
    expect(
      screen.getByText("I'll work this out and check with you before anything changes"),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(interpretQuickTextAction).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'dinner with the team', today: '2026-08-10' }),
    )
    // Nothing is added until the person says yes.
    expect(screen.getByLabelText('added')).toHaveTextContent('')
    expect(screen.getByText('Add this?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByLabelText('added')).toHaveTextContent('dinner with the team|badge-deon')
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('')
    expect(toast).toHaveBeenCalledWith('Added dinner with the team')
  })

  it('never sends a line the rules can read', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    await typeLine(user, 'lunch wed 1pm{Enter}')
    expect(interpretQuickTextAction).not.toHaveBeenCalled()
    expect(screen.getByLabelText('added')).toHaveTextContent('lunch|badge-deon')
  })

  it('moves an event after a yes, with an undo', async () => {
    const user = userEvent.setup()
    reply({ kind: 'edit', eventId: 'mock-dinner', date: '2026-08-15' })
    renderQuickAdd()
    await typeLine(user, 'move dinner to saturday{Enter}')
    expect(screen.getByText('Move this?')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Move' }))
    const moved = new Date(2026, 7, 15, 19).toISOString()
    expect(screen.getByLabelText('mock-dinner')).toHaveTextContent(`dinner date|${moved}|`)
    expect(toast).toHaveBeenCalledWith('Changed dinner date', expect.anything())
  })

  it('removes one day of a repeating event, and Undo brings it back', async () => {
    const user = userEvent.setup()
    reply({
      kind: 'delete',
      eventId: 'mock-gym',
      deleteScope: 'one',
      occurrenceDate: '2026-08-10',
    })
    renderQuickAdd()
    await typeLine(user, 'cancel the gym this week{Enter}')
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    const today = dateKey(new Date(2026, 7, 10))
    expect(screen.getByLabelText('mock-gym')).toHaveTextContent(today)
    const [, options] = vi.mocked(toast).mock.calls.at(-1) ?? []
    const undo = (options as unknown as { action: { onClick: () => void } }).action
    act(() => undo.onClick())
    expect(screen.getByLabelText('mock-gym')).not.toHaveTextContent(today)
  })

  it('removes a whole event after a yes', async () => {
    const user = userEvent.setup()
    reply({ kind: 'delete', eventId: 'mock-dinner' })
    renderQuickAdd()
    await typeLine(user, 'move dinner off the calendar{Enter}')
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.getByLabelText('mock-dinner')).toHaveTextContent('gone')
  })

  it('changes nothing when the person cancels', async () => {
    const user = userEvent.setup()
    reply({ kind: 'delete', eventId: 'mock-dinner' })
    renderQuickAdd()
    await typeLine(user, 'move dinner off the calendar{Enter}')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByLabelText('mock-dinner')).not.toHaveTextContent('gone')
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue(
      'move dinner off the calendar',
    )
  })

  it('answers a question with Ask and changes nothing', async () => {
    const user = userEvent.setup()
    reply({
      kind: 'find',
      matchingEventIds: ['mock-dinner'],
      message: 'Just dinner date on Wednesday.',
    })
    renderQuickAdd()
    await typeLine(user, 'what do we have on wednesday?')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(screen.getByText('Just dinner date on Wednesday.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('')
    expect(screen.getByLabelText('added')).toHaveTextContent('')
  })

  it('asks back when the line is unclear, keeping the line to rephrase', async () => {
    const user = userEvent.setup()
    reply({ kind: 'unclear', message: 'Which dinner do you mean?' })
    renderQuickAdd()
    await typeLine(user, 'move dinner{Enter}')
    expect(screen.getByText('Which dinner do you mean?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('move dinner')
  })

  it.each([
    ['busy', 'Too many tries just now. Wait a minute and try again.'],
    ['not-configured', "Smart add isn't set up on this server yet."],
    ['signed-out', 'Sign in again to use smart add.'],
    ['failed', "Couldn't reach smart add. Try again."],
  ] as const)('says so when smart add is %s', async (error, message) => {
    const user = userEvent.setup()
    vi.mocked(interpretQuickTextAction).mockResolvedValue({ ok: false, error })
    renderQuickAdd()
    await typeLine(user, 'dinner with the team{Enter}')
    expect(toast).toHaveBeenCalledWith(message)
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('treats an answer that does not fit the calendar as unsure', async () => {
    const user = userEvent.setup()
    reply({ kind: 'delete', eventId: 'made-up' })
    renderQuickAdd()
    await typeLine(user, 'cancel the party{Enter}')
    expect(toast).toHaveBeenCalledWith("I couldn't work that out. Try saying it another way.")
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })
})
