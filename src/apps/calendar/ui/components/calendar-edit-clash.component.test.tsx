import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { EventDraft } from '../../domain/calendar-event.entity'
import { MOCK_BADGES } from '../../server/calendar.container'
import { CalendarEditClash } from './calendar-edit-clash.component'

const now = new Date(2026, 7, 10, 12)
const theirs: EventDraft = {
  title: 'dinner',
  badgeId: 'badge-us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(2026, 7, 14, 19),
  endsAt: null,
  recurrence: 'weekly',
  recursUntil: null,
  location: 'home',
  notes: null,
  link: null,
}
const onUseLatest = vi.fn()
const onKeepMine = vi.fn()

const renderClash = (yours: EventDraft | null, isBusy = false) =>
  render(
    <CalendarEditClash
      theirs={theirs}
      yours={yours}
      badges={MOCK_BADGES}
      now={now}
      isBusy={isBusy}
      onUseLatest={onUseLatest}
      onKeepMine={onKeepMine}
    />,
  )

it('lists what differs, theirs and yours, and nothing else', () => {
  renderClash({
    ...theirs,
    badgeId: 'badge-ash',
    startsAt: new Date(2026, 7, 14, 20),
    recurrence: null,
    location: null,
  })
  const clash = within(screen.getByRole('group', { name: 'This changed since you opened it' }))
  const part = (name: string) => clash.getByText(name).parentElement
  expect(part('Who')).toHaveTextContent('Theirs: usYours: ash')
  expect(part('When')).toHaveTextContent('Theirs: Friday, Aug 14, 7pmYours: Friday, Aug 14, 8pm')
  expect(part('Repeats')).toHaveTextContent("Theirs: Repeats weeklyYours: Doesn't repeat")
  expect(part('Location')).toHaveTextContent('Theirs: homeYours: nothing')
  expect(clash.queryByText('Title')).not.toBeInTheDocument()
})

it('takes the focus, so it is seen and read out', () => {
  renderClash(theirs)
  expect(screen.getByText('This changed since you opened it')).toHaveFocus()
})

it('offers the latest or yours, and waits while one is being saved', () => {
  const { unmount } = renderClash(null)
  fireEvent.click(screen.getByRole('button', { name: 'Use the latest' }))
  fireEvent.click(screen.getByRole('button', { name: 'Keep mine' }))
  expect(onUseLatest).toHaveBeenCalledOnce()
  expect(onKeepMine).toHaveBeenCalledOnce()
  unmount()

  renderClash(theirs, true)
  expect(screen.getByRole('button', { name: 'Use the latest' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Keep mine' })).toBeDisabled()
})
