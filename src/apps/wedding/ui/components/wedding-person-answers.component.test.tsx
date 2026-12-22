import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingPersonAnswers } from './wedding-person-answers.component'

const person = {
  attendsChurch: true,
  attendsDinner: false,
  churchRsvp: 'maybe' as const,
  dinnerRsvp: 'waiting' as const,
}

it('shows each event with its own answers when on, and the check-back month for a maybe', () => {
  render(
    <WeddingPersonAnswers
      label="Mei"
      person={person}
      checkBack={{ church: '2027-06-01' }}
      onChange={vi.fn()}
    />,
  )
  const church = within(screen.getByRole('group', { name: 'Mei, church' }))
  const dinner = within(screen.getByRole('group', { name: 'Mei, dinner' }))
  expect(church.getByRole('button', { name: 'Church' })).toHaveAttribute('aria-pressed', 'true')
  expect(church.getByRole('button', { name: 'Maybe' })).toHaveAttribute('aria-pressed', 'true')
  expect(church.getByText('Check back in June 2027')).toBeInTheDocument()
  expect(dinner.getByRole('button', { name: 'Dinner' })).toHaveAttribute('aria-pressed', 'false')
  // Not invited to dinner: no dinner answers to pick.
  expect(dinner.queryByRole('button', { name: 'Yes' })).not.toBeInTheDocument()
})

it('reports each change against its event', () => {
  const onChange = vi.fn()
  const { rerender } = render(
    <WeddingPersonAnswers label="Mei" person={person} onChange={onChange} />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Dinner' }))
  fireEvent.click(screen.getByRole('button', { name: 'No' }))
  expect(onChange).toHaveBeenNthCalledWith(1, { attendsDinner: true })
  expect(onChange).toHaveBeenNthCalledWith(2, { churchRsvp: 'no' })
  rerender(
    <WeddingPersonAnswers
      label="Mei"
      person={{ ...person, attendsDinner: true }}
      onChange={onChange}
    />,
  )
  const dinner = within(screen.getByRole('group', { name: 'Mei, dinner' }))
  fireEvent.click(dinner.getByRole('button', { name: 'Yes' }))
  expect(onChange).toHaveBeenLastCalledWith({ dinnerRsvp: 'yes' })
})
