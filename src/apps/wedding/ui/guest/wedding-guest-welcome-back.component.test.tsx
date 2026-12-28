import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingGuestWelcomeBack } from './wedding-guest-welcome-back.component'

const me = {
  id: 'g1',
  name: 'Ben',
  greeting: null,
  howWeKnow: null,
  lastVisitAt: null,
  lastAnswers: [],
}

it('welcome back lists last answers; first visit shows no welcome back', () => {
  const { rerender } = render(<WeddingGuestWelcomeBack me={me} />)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  rerender(
    <WeddingGuestWelcomeBack
      me={{
        ...me,
        lastVisitAt: '2027-01-12T04:00:00Z',
        lastAnswers: [
          { guestId: 'g1', name: 'Ben', event: 'church', rsvp: 'yes', checkBackOn: null },
          { guestId: 'g1', name: 'Ben', event: 'dinner', rsvp: 'maybe', checkBackOn: '2027-03-01' },
          { guestId: 'g2', name: 'May', event: 'church', rsvp: 'no', checkBackOn: null },
        ],
      }}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Welcome back! Last time (12 Jan) you said: Ben: church Yes, dinner Maybe (March 2027) · May: church No',
  )
  rerender(<WeddingGuestWelcomeBack me={{ ...me, lastVisitAt: '2027-01-12T04:00:00Z' }} />)
  expect(screen.getByRole('status')).toHaveTextContent('Welcome back! You last visited on 12 Jan.')
})
