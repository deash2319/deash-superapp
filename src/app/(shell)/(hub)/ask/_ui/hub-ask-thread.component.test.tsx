import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HubAskThread } from './hub-ask-thread.component'

describe('HubAskThread', () => {
  it('shows each message and where an answer looked', () => {
    render(
      <HubAskThread
        isPending={false}
        messages={[
          { role: 'user', text: 'Which tray?' },
          {
            role: 'assistant',
            text: 'Tray 5.',
            looked: [
              { id: 'aligner.today', label: 'Aligner Tracker: today' },
              { id: 'aligner.recent', label: 'Aligner Tracker: last 7 days' },
            ],
          },
        ]}
      />,
    )

    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(
      screen.getByText('Looked at Aligner Tracker: today, Aligner Tracker: last 7 days'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('announces a failed answer', () => {
    render(
      <HubAskThread
        isPending={false}
        messages={[{ role: 'assistant', text: 'Try again.', isFailed: true }]}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Try again.')
  })

  it('shows that it is looking while an answer is coming', () => {
    render(<HubAskThread isPending messages={[{ role: 'user', text: 'Hi' }]} />)

    expect(screen.getByRole('status')).toHaveTextContent('Looking at your data')
  })
})
