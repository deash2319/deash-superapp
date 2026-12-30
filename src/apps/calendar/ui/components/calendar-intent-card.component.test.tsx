import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import type { CalendarIntent } from '../../domain/calendar-intent.entity'
import { MOCK_BADGES, createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarIntentCard, describeEvent } from './calendar-intent-card.component'

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

/** With the sample calendar around it, as a plan is compared with what is on. */
const renderCalendar = (ui: ReactElement) =>
  render(ui, {
    wrapper: ({ children }) => (
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        {children}
      </CalendarTestStore>
    ),
  })
const events = createCalendarMocks(now).events
const byId = (id: string) => events.find((item) => item.id === id) as CalendarEvent
const dinner = byId('mock-dinner')

const renderCard = (intent: CalendarIntent) => {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  renderCalendar(
    <CalendarIntentCard
      intent={intent}
      badges={MOCK_BADGES}
      now={now}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  )
  return { onConfirm, onCancel }
}

describe('describeEvent', () => {
  it('writes the title, day, time and who', () => {
    expect(describeEvent(dinner, MOCK_BADGES, now)).toBe('dinner date · Wed Aug 12 7pm–9pm · us')
    expect(describeEvent(byId('mock-holiday'), MOCK_BADGES, now)).toBe(
      'beach holiday · Aug 30–Sep 4 · us',
    )
    expect(describeEvent(byId('mock-gym'), MOCK_BADGES, now)).toMatch(/· ash · repeats weekly$/)
  })
})

describe('CalendarIntentCard', () => {
  it('asks before adding and adds only on Add', async () => {
    const user = userEvent.setup()
    const draft = { ...dinner, title: 'lunch', startsAt: new Date(2026, 7, 11, 13), endsAt: null }
    const { onConfirm, onCancel } = renderCard({ kind: 'add', draft })
    expect(
      screen.getByRole('region', { name: 'Check before anything changes' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Add this?')).toBeInTheDocument()
    expect(screen.getByText('lunch · Tomorrow Aug 11 1pm · us')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('shows a move as from and to', () => {
    renderCard({
      kind: 'edit',
      event: dinner,
      draft: { ...dinner, startsAt: new Date(2026, 7, 15, 19), endsAt: new Date(2026, 7, 15, 21) },
    })
    expect(screen.getByText('Move this?')).toBeInTheDocument()
    expect(screen.getByText('From: dinner date · Wed Aug 12 7pm–9pm · us')).toBeInTheDocument()
    expect(screen.getByText('To: dinner date · Sat Aug 15 7pm–9pm · us')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Move' })).toBeInTheDocument()
  })

  it('says what is on at the new time, but not that it clashes with itself', () => {
    const draft = { ...dinner, startsAt: new Date(2026, 7, 24, 7, 30), endsAt: null }
    renderCard({ kind: 'edit', event: dinner, draft })
    expect(screen.getByText('ash has gym at 7am')).toBeInTheDocument()
  })

  it('calls a rename a change, saved with Save', () => {
    renderCard({ kind: 'edit', event: dinner, draft: { ...dinner, title: 'anniversary dinner' } })
    expect(screen.getByText('Change this?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })

  it('says when a removal takes every repeat, or just one day', () => {
    const gym = byId('mock-gym')
    const { unmount } = renderCalendar(
      <CalendarIntentCard
        intent={{ kind: 'delete', event: gym }}
        badges={MOCK_BADGES}
        now={now}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.getByText('Remove every repeat?')).toBeInTheDocument()
    unmount()
    renderCard({ kind: 'delete-one', event: gym, day: new Date(2026, 7, 17) })
    expect(screen.getByText('Remove just this day?')).toBeInTheDocument()
    expect(screen.getByText('gym · Mon Aug 17')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument()
  })

  it('removes a one-off with Remove, and Cancel changes nothing', async () => {
    const user = userEvent.setup()
    const { onConfirm, onCancel } = renderCard({ kind: 'delete', event: dinner })
    expect(screen.getByText('Remove this?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('shows an answer with its events and only a Close button', async () => {
    const user = userEvent.setup()
    const { onCancel } = renderCard({
      kind: 'find',
      message: 'Just dinner date on Wednesday.',
      events: [dinner],
    })
    expect(screen.getByText('Just dinner date on Wednesday.')).toBeInTheDocument()
    expect(screen.getByText('dinner date · Wed Aug 12 7pm–9pm · us')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add|Move|Remove|Save/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('shows the question back when the line was unclear', () => {
    renderCard({ kind: 'unclear', message: 'Which dinner, Wednesday or Saturday?' })
    expect(screen.getByText('Which dinner, Wednesday or Saturday?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })
})
