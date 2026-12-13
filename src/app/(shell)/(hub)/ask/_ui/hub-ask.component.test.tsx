import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HubAsk, type AskAction } from './hub-ask.component'

const looked = [{ id: 'aligner.today', label: 'Aligner Tracker: today' }]

const setup = (ask: AskAction) => {
  render(<HubAsk appNames={['Aligner Tracker']} suggestions={['Which tray am I on?']} ask={ask} />)
  return userEvent.setup()
}

const conversation = () => within(screen.getByRole('log', { name: 'Conversation' }))

describe('HubAsk', () => {
  it('starts with suggestions and says which apps it can read', () => {
    setup(vi.fn())

    expect(screen.getByRole('heading', { name: 'Ask about our apps' })).toBeInTheDocument()
    expect(screen.getByText(/I can read Aligner Tracker/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Which tray am I on?' })).toBeInTheDocument()
  })

  it('sends a typed question and shows the answer with where it looked', async () => {
    const ask = vi.fn<AskAction>(async () => ({
      ok: true,
      value: { text: 'You are on tray 5 of 20.', looked },
    }))
    const user = setup(ask)

    await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'Which tray?{Enter}')

    expect(await conversation().findByText('You are on tray 5 of 20.')).toBeInTheDocument()
    expect(conversation().getByText('Which tray?')).toBeInTheDocument()
    expect(conversation().getByText('Looked at Aligner Tracker: today')).toBeInTheDocument()
    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ question: 'Which tray?', history: [] }),
    )
    expect(screen.getByRole('textbox', { name: 'Your question' })).toHaveValue('')
  })

  it('sends earlier turns as history, but not failed ones', async () => {
    const ask = vi
      .fn<AskAction>()
      .mockResolvedValueOnce({ ok: false, error: 'rate-limited' })
      .mockResolvedValueOnce({ ok: true, value: { text: 'Tray 5.', looked } })
      .mockResolvedValueOnce({ ok: true, value: { text: 'Yes.', looked: [] } })
    const user = setup(ask)
    const box = screen.getByRole('textbox', { name: 'Your question' })

    await user.type(box, 'First{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again in a minute')
    await user.type(box, 'Which tray?{Enter}')
    await conversation().findByText('Tray 5.')
    await user.type(box, 'On time?{Enter}')
    await conversation().findByText('Yes.')

    expect(ask.mock.calls[2]?.[0].history).toEqual([
      { role: 'user', text: 'Which tray?' },
      { role: 'assistant', text: 'Tray 5.' },
    ])
  })

  it('asks a suggestion with one tap and can start over', async () => {
    const ask = vi.fn<AskAction>(async () => ({ ok: true, value: { text: 'Tray 5.', looked } }))
    const user = setup(ask)

    await user.click(screen.getByRole('button', { name: 'Which tray am I on?' }))
    await conversation().findByText('Tray 5.')
    await user.click(screen.getByRole('button', { name: 'New chat' }))

    expect(screen.getByRole('heading', { name: 'Ask about our apps' })).toBeInTheDocument()
  })

  it('shows a plain message when the request itself fails', async () => {
    const user = setup(vi.fn<AskAction>(async () => Promise.reject(new Error('offline'))))

    await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'Hello{Enter}')

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent("I couldn't get an answer just now."),
    )
  })
})
