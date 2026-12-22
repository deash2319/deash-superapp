import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NEW_GUEST_FIELDS, type Guest } from '../../domain/wedding-invite.entity'
import { WeddingOverdueSeats } from './wedding-overdue-seats.component'

const guest = (name: string, overrides: Partial<Guest> = {}): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id: name.toLowerCase(),
  inviteId: `invite-${name}`,
  name,
  position: 0,
  ...overrides,
})

it('lists maybes and no-replies, and keeps or releases each seat', () => {
  const onKeep = vi.fn()
  const onRelease = vi.fn()
  const kim = guest('Kim', { dinnerRsvp: 'maybe' })
  const lou = guest('Lou')
  render(<WeddingOverdueSeats overdue={[kim, lou]} onKeep={onKeep} onRelease={onRelease} />)
  const section = screen.getByRole('region', { name: 'Past their reply-by date' })
  expect(section).toHaveTextContent('Past their reply-by date · 2')
  expect(section).toHaveTextContent('KimMaybe')
  expect(section).toHaveTextContent('LouNo reply')
  fireEvent.click(screen.getByRole('button', { name: "Keep Kim's seat" }))
  fireEvent.click(screen.getByRole('button', { name: "Release Lou's seat" }))
  expect(onKeep).toHaveBeenCalledWith(kim)
  expect(onRelease).toHaveBeenCalledWith(lou)
})

it('is hidden with nobody overdue', () => {
  render(<WeddingOverdueSeats overdue={[]} onKeep={vi.fn()} onRelease={vi.fn()} />)
  expect(screen.queryByRole('region')).not.toBeInTheDocument()
})
