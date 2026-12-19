import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { GroupMember } from '../../domain/wedding-guest-page.entity'
import { answerRsvp } from '../../server/wedding-guest.actions'
import { WeddingGuestRsvpCard } from './wedding-guest-rsvp-card.component'

vi.mock('../../server/wedding-guest.actions', () => ({ answerRsvp: vi.fn() }))

const may: GroupMember = {
  id: 'may',
  name: 'Auntie May',
  attendsChurch: true,
  attendsDinner: true,
  rsvp: 'waiting',
  checkBackOn: null,
  answeredAt: null,
  answeredByName: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(answerRsvp).mockResolvedValue({ ok: true, value: undefined })
})

const renderCard = (member: GroupMember, today = '2026-12-20') =>
  render(
    <ul>
      <WeddingGuestRsvpCard member={member} today={today} replyBy="2027-03-31" isMe={false} />
    </ul>,
  )

it('saves an answer the moment it is tapped', async () => {
  renderCard(may)
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
  expect(screen.getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true')
  await vi.waitFor(() => expect(answerRsvp).toHaveBeenCalledWith('may', 'yes', null))
})

it('church-only guest sees no dinner line', () => {
  renderCard({ ...may, attendsDinner: false })
  expect(screen.getByText('⛪ Church ceremony')).toBeInTheDocument()
  expect(screen.queryByText('🍽 Dinner')).not.toBeInTheDocument()
})

it('maybe opens the month picker; a month after reply-by shows the warm note', async () => {
  renderCard(may)
  fireEvent.click(screen.getByRole('button', { name: 'Maybe' }))
  const picker = screen.getByLabelText('Check back with me in')
  expect(screen.getByRole('option', { name: 'January 2027' })).toBeInTheDocument()
  fireEvent.change(picker, { target: { value: '2027-02-01' } })
  expect(screen.queryByText(/asking everyone to reply by/)).not.toBeInTheDocument()
  fireEvent.change(picker, { target: { value: '2027-08-01' } })
  expect(screen.getByText(/check in with you in August 2027/)).toHaveTextContent('31 March 2027')
  await vi.waitFor(() => expect(answerRsvp).toHaveBeenLastCalledWith('may', 'maybe', '2027-08-01'))
})

it('after the reply-by date the cards are read-only and say message us', () => {
  renderCard({ ...may, rsvp: 'maybe', checkBackOn: '2027-06-01' }, '2027-04-01')
  expect(screen.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument()
  expect(screen.getByText(/Maybe · we’ll check in June 2027/)).toHaveTextContent('message us')
})

it('puts the answer back and explains when saving fails', async () => {
  vi.mocked(answerRsvp).mockResolvedValue({ ok: false, error: 'rsvp-closed' })
  renderCard(may)
  fireEvent.click(screen.getByRole('button', { name: 'No' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Replies have closed')
  expect(screen.getByRole('button', { name: 'No' })).toHaveAttribute('aria-pressed', 'false')
})

it('says who answered', () => {
  renderCard({
    ...may,
    rsvp: 'yes',
    answeredByName: 'Uncle Ben',
    answeredAt: '2027-01-03T04:00:00Z',
  })
  expect(screen.getByText('Answered by Uncle Ben, 3 Jan')).toBeInTheDocument()
})
