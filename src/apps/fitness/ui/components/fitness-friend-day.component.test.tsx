import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { sampleCard } from '../fitness-friend-test-app'
import { FriendDay } from './fitness-friend-day.component'

it('shows the training with its muscles, and how near the targets are', () => {
  const { container } = render(<FriendDay card={sampleCard()} />)
  const training = screen.getByRole('list', { name: 'Training' })
  expect(training).toHaveTextContent('East Coast run30 min · 4.7 km')
  expect(screen.getByRole('img', { name: 'What Ant trained, from the front' })).toBeInTheDocument()
  expect(container.querySelector('[data-part="quads"]')).toHaveAttribute(
    'fill',
    'var(--body-worked)',
  )
  expect(container.querySelector('[data-part="chest"]')).not.toHaveAttribute(
    'fill',
    'var(--body-worked)',
  )
  const totals = within(screen.getByRole('list', { name: 'Totals' })).getAllByRole('listitem')
  expect(totals.map((row) => row.textContent)).toEqual([
    'Protein 103 gHalfway',
    'Water Target reached',
    'Steps 10,000',
  ])
  expect(totals[0]?.querySelectorAll('[data-filled="true"]')).toHaveLength(2)
  expect(totals[1]?.querySelectorAll('[data-filled="true"]')).toHaveLength(4)
})

it('says nothing about training that is not shared', () => {
  render(<FriendDay card={sampleCard({ sessions: undefined })} />)
  expect(screen.queryByText(/workout/i)).not.toBeInTheDocument()
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})

it('says when there is none yet, and when nothing at all is shared', () => {
  const { rerender } = render(<FriendDay card={sampleCard({ sessions: [] })} />)
  expect(screen.getByText('No workout yet today')).toBeInTheDocument()
  rerender(<FriendDay card={sampleCard({ sessions: undefined, numbers: {}, levels: {} })} />)
  expect(screen.getByText(/Nothing is shared yet/)).toBeInTheDocument()
})

it('draws a friend’s words as text, never as HTML', () => {
  const title = '<img src=x onerror=alert(1)>'
  const { container } = render(
    <FriendDay
      card={sampleCard({
        sessions: [{ type: 'other', title, minutes: null, km: null, muscles: [] }],
      })}
    />,
  )
  expect(screen.getByText(title)).toBeInTheDocument()
  expect(container.querySelector('img')).toBeNull()
})
