import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AskInSessionValue } from '@/lib/assistant/assistant-ask-in-session.use-case'
import { HubAsk, type AskAction, type HubAskChat } from './hub-ask.component'

const looked = [{ id: 'aligner.today', label: 'Aligner Tracker: today' }]
const chatId = '6f1c2b0a-5d3e-4c8f-9a7b-1e2d3c4b5a69'

const answered = (text: string, questionId = 'q1'): { ok: true; value: AskInSessionValue } => ({
  ok: true,
  value: { sessionId: chatId, questionId, reply: { ok: true, value: { text, looked } } },
})

const unanswered = (questionId = 'q1'): { ok: true; value: AskInSessionValue } => ({
  ok: true,
  value: { sessionId: chatId, questionId, reply: { ok: false, error: 'rate-limited' } },
})

const setup = (ask: AskAction, chat?: HubAskChat) => {
  render(
    <HubAsk
      appNames={['Aligner Tracker']}
      suggestions={['Which tray am I on?']}
      ask={ask}
      chat={chat}
    />,
  )
  return userEvent.setup()
}

const conversation = () => within(screen.getByRole('log', { name: 'Conversation' }))
const box = () => screen.getByRole('textbox', { name: 'Your question' })

afterEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('HubAsk', () => {
  it('starts with suggestions, says which apps it can read and links to past chats', () => {
    setup(vi.fn())

    expect(screen.getByRole('heading', { name: 'Ask about our apps' })).toBeInTheDocument()
    expect(screen.getByText(/I can read Aligner Tracker/)).toBeInTheDocument()
    expect(screen.getByText('Only you can see your chats.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Which tray am I on?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Past chats' })).toHaveAttribute('href', '/ask/history')
  })

  it('starts a chat with the first question and moves to its address', async () => {
    const ask = vi.fn<AskAction>(async () => answered('You are on tray 5 of 20.'))
    const user = setup(ask)

    await user.type(box(), 'Which tray?{Enter}')

    expect(await conversation().findByText('You are on tray 5 of 20.')).toBeInTheDocument()
    expect(conversation().getByText('Which tray?')).toBeInTheDocument()
    expect(conversation().getByText('Looked at Aligner Tracker: today')).toBeInTheDocument()
    expect(ask).toHaveBeenCalledWith({
      sessionId: undefined,
      question: 'Which tray?',
      timeZone: expect.any(String),
    })
    expect(window.location.pathname).toBe(`/ask/${chatId}`)
    expect(box()).toHaveValue('')
  })

  it('asks follow-ups in the same chat; the server sends the earlier turns', async () => {
    const ask = vi
      .fn<AskAction>()
      .mockResolvedValueOnce(answered('Tray 5.'))
      .mockResolvedValueOnce(answered('Yes.', 'q2'))
    const user = setup(ask)

    await user.type(box(), 'Which tray?{Enter}')
    await conversation().findByText('Tray 5.')
    await user.type(box(), 'On time?{Enter}')
    await conversation().findByText('Yes.')

    expect(ask.mock.calls[1]?.[0]).toEqual({
      sessionId: chatId,
      question: 'On time?',
      timeZone: expect.any(String),
    })
  })

  it('offers to ask an unanswered question again, without typing it again', async () => {
    const ask = vi
      .fn<AskAction>()
      .mockResolvedValueOnce(unanswered())
      .mockResolvedValueOnce(answered('Tray 5.'))
    const user = setup(ask)

    await user.type(box(), 'Which tray?{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again in a minute')
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await conversation().findByText('Tray 5.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(conversation().getAllByText('Which tray?')).toHaveLength(1)
    expect(ask.mock.calls[1]?.[0]).toEqual({
      sessionId: chatId,
      retryOf: 'q1',
      question: 'Which tray?',
      timeZone: expect.any(String),
    })
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('opens a saved chat, and offers a retry when its last question went unanswered', async () => {
    const ask = vi.fn<AskAction>(async () => answered('Tray 5.', 'q2'))
    const user = setup(ask, {
      sessionId: chatId,
      messages: [
        { id: 'q1', role: 'user', text: 'Hello' },
        { id: 'a1', role: 'assistant', text: 'Hi.' },
        { id: 'q2', role: 'user', text: 'Which tray?', isFailed: true },
      ],
    })

    expect(conversation().getByText('Hi.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await conversation().findByText('Tray 5.')).toBeInTheDocument()
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ sessionId: chatId, retryOf: 'q2' }))
  })

  it('asks a suggestion with one tap and can start a new chat', async () => {
    const ask = vi.fn<AskAction>(async () => answered('Tray 5.'))
    const user = setup(ask)

    await user.click(screen.getByRole('button', { name: 'Which tray am I on?' }))
    await conversation().findByText('Tray 5.')
    await user.click(screen.getByRole('button', { name: 'New chat' }))

    expect(screen.getByRole('heading', { name: 'Ask about our apps' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/ask')
    await user.type(box(), 'Fresh{Enter}')
    expect(ask).toHaveBeenLastCalledWith(expect.objectContaining({ sessionId: undefined }))
  })

  it('says so when the chat is gone or they are signed out, with no retry', async () => {
    const user = setup(vi.fn<AskAction>(async () => ({ ok: false, error: 'not-found' })))

    await user.type(box(), 'Hello{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent("This chat isn't here anymore.")
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows a plain message when the request itself fails', async () => {
    const user = setup(vi.fn<AskAction>(async () => Promise.reject(new Error('offline'))))

    await user.type(box(), 'Hello{Enter}')

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent("I couldn't get an answer just now."),
    )
  })
})
