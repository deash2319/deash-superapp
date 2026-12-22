import { fireEvent, render, screen, within } from '@testing-library/react'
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
  churchRsvp: 'waiting',
  churchCheckBackOn: null,
  dinnerRsvp: 'waiting',
  dinnerCheckBackOn: null,
  replyBy: '2027-03-31',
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
      <WeddingGuestRsvpCard member={member} today={today} isMe={false} />
    </ul>,
  )

const block = (event: 'church' | 'dinner') =>
  within(screen.getByRole('group', { name: `Is Auntie May coming to ${event}?` }))

it('answers church and dinner apart', async () => {
  renderCard(may)
  fireEvent.click(block('church').getByRole('button', { name: 'Yes' }))
  fireEvent.click(block('dinner').getByRole('button', { name: 'No' }))
  expect(block('church').getByRole('button', { name: 'Yes' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await vi.waitFor(() => expect(answerRsvp).toHaveBeenCalledWith('may', 'church', 'yes', null))
  await vi.waitFor(() => expect(answerRsvp).toHaveBeenCalledWith('may', 'dinner', 'no', null))
})

it('church-only guest sees no dinner block', () => {
  renderCard({ ...may, attendsDinner: false })
  expect(screen.getByText('⛪ Church ceremony')).toBeInTheDocument()
  expect(screen.queryByText('🍽 Dinner')).not.toBeInTheDocument()
  expect(screen.getAllByRole('group')).toHaveLength(1)
})

it('after the reply-by date the answers are read-only and say message us', () => {
  renderCard(
    { ...may, churchRsvp: 'maybe', churchCheckBackOn: '2027-06-01', dinnerRsvp: 'yes' },
    '2027-04-01',
  )
  expect(screen.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument()
  expect(screen.getByText('Maybe · we’ll check in June 2027')).toBeInTheDocument()
  expect(screen.getByText(/Replies closed on 31 March 2027/)).toHaveTextContent('message us')
})

it('uses their own reply-by date', () => {
  renderCard({ ...may, replyBy: '2027-04-14' }, '2027-04-10')
  expect(screen.getAllByRole('group')).toHaveLength(2)
})

it('says who answered until someone answers again', async () => {
  renderCard({
    ...may,
    churchRsvp: 'yes',
    answeredByName: 'Uncle Ben',
    answeredAt: '2027-01-03T04:00:00Z',
  })
  expect(screen.getByText('Answered by Uncle Ben, 3 Jan')).toBeInTheDocument()
  fireEvent.click(block('dinner').getByRole('button', { name: 'Yes' }))
  await vi.waitFor(() => expect(screen.queryByText(/Answered by/)).not.toBeInTheDocument())
})
