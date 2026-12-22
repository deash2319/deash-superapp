import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NEW_GUEST_FIELDS, type Guest } from '../../domain/wedding-invite.entity'
import { WeddingWaitlist } from './wedding-waitlist.component'

const guest = (name: string, waitlistPosition: number): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id: name.toLowerCase(),
  inviteId: `invite-${name}`,
  name,
  position: 0,
  attendsDinner: false,
  dinnerUndecided: true,
  waitlistPosition,
})

const waitlist = ['Ana', 'Ben', 'Cal', 'Dee'].map(guest)

const renderList = (seatsFree: number | null = 3, people = waitlist) => {
  const props = { onInvite: vi.fn(), onReorder: vi.fn(), onClose: vi.fn() }
  render(
    <WeddingWaitlist
      waitlist={people}
      describe={(each) => (each.name === 'Ana' ? 'Group A' : null)}
      seatsFree={seatsFree}
      {...props}
    />,
  )
  return props
}

it('lists the first three in order, with seats free, and shows all on request', () => {
  renderList()
  const section = within(screen.getByRole('region', { name: 'Waitlist' }))
  expect(section.getByRole('heading')).toHaveTextContent('Waitlist · 4')
  expect(section.getByText('3 seats free')).toBeInTheDocument()
  expect(section.getByText('Group A')).toBeInTheDocument()
  expect(section.getAllByRole('listitem')).toHaveLength(3)
  fireEvent.click(section.getByRole('button', { name: 'Show all 4' }))
  expect(section.getAllByRole('listitem')).toHaveLength(4)
  expect(
    section.getByText('Invite gives them 14 days to reply. You still send the message yourself.'),
  ).toBeInTheDocument()
})

it('invites with one tap while seats are free', () => {
  const { onInvite } = renderList()
  fireEvent.click(screen.getByRole('button', { name: 'Invite Ben' }))
  expect(onInvite).toHaveBeenCalledWith(waitlist[1])
})

it('asks first when dinner is full', () => {
  const { onInvite } = renderList(0)
  expect(screen.getByText('No seats free')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Invite Ana' }))
  expect(onInvite).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('Dinner is full. Invite Ana anyway?')
  fireEvent.click(screen.getByRole('button', { name: 'Invite anyway' }))
  expect(onInvite).toHaveBeenCalledWith(waitlist[0])
})

it('says to set the limit when there is none', () => {
  renderList(null)
  expect(screen.getByText('Set the dinner limit to see free seats.')).toBeInTheDocument()
})

it('moves people up and down, sending the whole new order', () => {
  const { onReorder } = renderList()
  expect(screen.getByRole('button', { name: 'Move Ana up' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Move Ben up' }))
  expect(onReorder).toHaveBeenLastCalledWith(['ben', 'ana', 'cal', 'dee'])
  fireEvent.click(screen.getByRole('button', { name: 'Move Ben down' }))
  expect(onReorder).toHaveBeenLastCalledWith(['ana', 'cal', 'ben', 'dee'])
})

it('closes the waitlist only after asking', () => {
  const { onClose } = renderList()
  fireEvent.click(screen.getByRole('button', { name: 'Close the waitlist' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Make the 4 people left church only?')
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Close the waitlist' }))
  fireEvent.click(screen.getByRole('button', { name: 'Make church only' }))
  expect(onClose).toHaveBeenCalled()
})

it('is hidden with nobody on it', () => {
  renderList(3, [])
  expect(screen.queryByRole('region', { name: 'Waitlist' })).not.toBeInTheDocument()
})
