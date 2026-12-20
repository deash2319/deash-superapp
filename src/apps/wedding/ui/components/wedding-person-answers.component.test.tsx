import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingPersonAnswers } from './wedding-person-answers.component'

const person = { attendsChurch: true, attendsDinner: false, rsvp: 'maybe' as const }

it('shows one person’s parts and answer, with the check-back month for a maybe', () => {
  render(
    <WeddingPersonAnswers
      label="Mei"
      person={person}
      checkBackOn="2027-06-01"
      onChange={vi.fn()}
    />,
  )
  const mei = within(screen.getByRole('group', { name: 'Mei' }))
  expect(mei.getByRole('button', { name: 'Church' })).toHaveAttribute('aria-pressed', 'true')
  expect(mei.getByRole('button', { name: 'Dinner' })).toHaveAttribute('aria-pressed', 'false')
  expect(mei.getByRole('button', { name: 'Maybe' })).toHaveAttribute('aria-pressed', 'true')
  expect(mei.getByText('Check back in June 2027')).toBeInTheDocument()
})

it('reports each change', () => {
  const onChange = vi.fn()
  render(<WeddingPersonAnswers label="Mei" person={person} onChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'Dinner' }))
  fireEvent.click(screen.getByRole('button', { name: 'No' }))
  expect(onChange).toHaveBeenNthCalledWith(1, { attendsDinner: true })
  expect(onChange).toHaveBeenNthCalledWith(2, { rsvp: 'no' })
})
