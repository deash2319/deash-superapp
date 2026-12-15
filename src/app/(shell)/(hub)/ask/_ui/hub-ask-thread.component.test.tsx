import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AssistantMessage } from '@/lib/assistant/assistant-session.entity'
import { HubAskThread, toHubAskMessages } from './hub-ask-thread.component'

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

describe('toHubAskMessages', () => {
  const at = new Date('2026-12-14T05:00:00.000Z')
  const saved: AssistantMessage[] = [
    { id: 'q1', position: 1, role: 'user', text: 'Hi', replyToId: null, looked: [], createdAt: at },
    {
      id: 'a1',
      position: 2,
      role: 'assistant',
      text: 'Hello.',
      replyToId: 'q1',
      looked: [],
      createdAt: at,
    },
    {
      id: 'q2',
      position: 3,
      role: 'user',
      text: 'Tray?',
      replyToId: null,
      looked: [],
      createdAt: at,
    },
  ]

  it('marks questions that never got an answer', () => {
    expect(toHubAskMessages(saved)).toEqual([
      { id: 'q1', role: 'user', text: 'Hi', looked: [], isFailed: false },
      { id: 'a1', role: 'assistant', text: 'Hello.', looked: [], isFailed: false },
      { id: 'q2', role: 'user', text: 'Tray?', looked: [], isFailed: true },
    ])
  })
})
