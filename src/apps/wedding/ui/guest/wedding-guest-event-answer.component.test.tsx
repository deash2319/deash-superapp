import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { DateKey } from '../../domain/wedding-day.entity'
import type { WeddingEvent } from '../../domain/wedding.constants'
import { answerRsvp } from '../../server/wedding-guest.actions'
import { WeddingGuestEventAnswer } from './wedding-guest-event-answer.component'

vi.mock('../../server/wedding-guest.actions', () => ({ answerRsvp: vi.fn() }))

const onSaved = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(answerRsvp).mockResolvedValue({ ok: true, value: undefined })
})

const renderAnswer = (
  event: WeddingEvent,
  {
    replyBy = '2027-03-31',
    today = '2026-12-20',
  }: { replyBy?: DateKey | null; today?: DateKey } = {},
) =>
  render(
    <WeddingGuestEventAnswer
      guestId="ben"
      name="Uncle Ben"
      event={event}
      rsvp="waiting"
      checkBackOn={null}
      today={today}
      replyBy={replyBy}
      onSaved={onSaved}
    />,
  )

it('saves an answer the moment it is tapped', async () => {
  renderAnswer('church')
  expect(screen.getByRole('group', { name: 'Is Uncle Ben coming to church?' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
  expect(screen.getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true')
  await vi.waitFor(() => expect(answerRsvp).toHaveBeenCalledWith('ben', 'church', 'yes', null))
  expect(onSaved).toHaveBeenCalled()
})

it('a church maybe can pick any month, with the warm note after the reply-by date', async () => {
  renderAnswer('church')
  fireEvent.click(screen.getByRole('button', { name: 'Maybe' }))
  const picker = screen.getByLabelText('Check back with me in')
  expect(screen.getByRole('option', { name: 'August 2027' })).toBeInTheDocument()
  fireEvent.change(picker, { target: { value: '2027-02-01' } })
  expect(screen.queryByText(/asking everyone to reply by/)).not.toBeInTheDocument()
  fireEvent.change(picker, { target: { value: '2027-08-01' } })
  expect(screen.getByText(/check in with you in August 2027/)).toHaveTextContent('31 March 2027')
  await vi.waitFor(() =>
    expect(answerRsvp).toHaveBeenLastCalledWith('ben', 'church', 'maybe', '2027-08-01'),
  )
})

it('a dinner maybe picks only months up to the reply-by date and is told the seat is held', () => {
  renderAnswer('dinner')
  fireEvent.click(screen.getByRole('button', { name: 'Maybe' }))
  expect(screen.getByRole('option', { name: 'March 2027' })).toBeInTheDocument()
  expect(screen.queryByRole('option', { name: 'April 2027' })).not.toBeInTheDocument()
  expect(
    screen.getByText('We’ll hold your seat until 31 March 2027. Please let us know by then.'),
  ).toBeInTheDocument()
})

it('hides the picker with no months left, and the sentence with no date', () => {
  const { unmount } = renderAnswer('dinner', { replyBy: '2026-12-31' })
  fireEvent.click(screen.getByRole('button', { name: 'Maybe' }))
  expect(screen.queryByLabelText('Check back with me in')).not.toBeInTheDocument()
  expect(screen.getByText(/We’ll hold your seat until 31 December 2026/)).toBeInTheDocument()
  unmount()
  renderAnswer('dinner', { replyBy: null })
  fireEvent.click(screen.getByRole('button', { name: 'Maybe' }))
  expect(screen.getByLabelText('Check back with me in')).toBeInTheDocument()
  expect(screen.queryByText(/hold your seat/)).not.toBeInTheDocument()
})

it('shows only the answer after the reply-by date', () => {
  renderAnswer('dinner', { today: '2027-04-01' })
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByText('Waiting')).toBeInTheDocument()
})

it('puts the answer back and explains when saving fails', async () => {
  vi.mocked(answerRsvp).mockResolvedValue({ ok: false, error: 'rsvp-closed' })
  renderAnswer('dinner')
  fireEvent.click(screen.getByRole('button', { name: 'No' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Replies have closed')
  expect(screen.getByRole('button', { name: 'No' })).toHaveAttribute('aria-pressed', 'false')
  expect(onSaved).not.toHaveBeenCalled()
})
