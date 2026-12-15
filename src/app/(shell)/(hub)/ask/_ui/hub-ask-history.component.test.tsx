import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssistantSession } from '@/lib/assistant/assistant-session.entity'
import { HubAskHistory, sessionSubtitle } from './hub-ask-history.component'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const trays: AssistantSession = {
  id: 's1',
  title: 'Which tray?',
  messageCount: 4,
  lastMessageAt: new Date('2026-12-14T05:00:00.000Z'),
}
const meals: AssistantSession = {
  id: 's2',
  title: 'Dinner ideas',
  messageCount: 1,
  lastMessageAt: new Date('2026-12-12T05:00:00.000Z'),
}

const ok = { ok: true, value: undefined } as const

const setup = (actions: Partial<Parameters<typeof HubAskHistory>[0]> = {}) => {
  const props = {
    sessions: [trays, meals],
    rename: vi.fn(async () => ok),
    remove: vi.fn(async () => ok),
    restore: vi.fn(async () => ok),
    ...actions,
  }
  render(<HubAskHistory {...props} />)
  return { ...props, user: userEvent.setup() }
}

const rows = () => screen.getAllByRole('listitem')

beforeEach(() => {
  toast.mockClear()
  toast.error.mockClear()
})

describe('sessionSubtitle', () => {
  it('says when the chat was last used and how long it is', () => {
    expect(sessionSubtitle(trays)).toBe('14 Dec · 4 messages')
    expect(sessionSubtitle(meals)).toBe('12 Dec · 1 message')
  })
})

describe('HubAskHistory', () => {
  it('lists each chat as a link that opens it', () => {
    setup()

    expect(screen.getByRole('heading', { name: 'Past chats' })).toBeInTheDocument()
    expect(screen.getByText('Only you can see these.')).toBeInTheDocument()
    expect(within(rows()[0]!).getByRole('link')).toHaveAttribute('href', '/ask/s1')
    expect(within(rows()[1]!).getByText('Dinner ideas')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New chat' })).toHaveAttribute('href', '/ask')
  })

  it('says so when there are no chats yet', () => {
    setup({ sessions: [] })
    expect(screen.getByRole('heading', { name: 'No chats yet' })).toBeInTheDocument()
  })

  it('renames a chat', async () => {
    const { user, rename } = setup()

    await user.click(screen.getByRole('button', { name: 'Rename Which tray?' }))
    const name = screen.getByRole('textbox', { name: 'Chat name' })
    await user.clear(name)
    await user.type(name, 'Trays{Enter}')

    expect(rename).toHaveBeenCalledWith('s1', 'Trays')
    expect(await screen.findByText('Trays')).toBeInTheDocument()
  })

  it('puts the old name back when renaming fails', async () => {
    const { user } = setup({
      rename: vi.fn(async () => ({ ok: false, error: 'not-found' }) as const),
    })

    await user.click(screen.getByRole('button', { name: 'Rename Which tray?' }))
    await user.type(screen.getByRole('textbox', { name: 'Chat name' }), '!{Enter}')

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Couldn't rename the chat. Try again."),
    )
    expect(screen.getByText('Which tray?')).toBeInTheDocument()
  })

  it('deletes a chat with Undo, which brings it back in its place', async () => {
    const { user, remove, restore } = setup()

    await user.click(screen.getByRole('button', { name: 'Delete Which tray?' }))

    expect(remove).toHaveBeenCalledWith('s1')
    expect(screen.queryByText('Which tray?')).not.toBeInTheDocument()
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Chat deleted', expect.anything()))

    const undo = toast.mock.calls[0]?.[1] as { action: { onClick: () => void } }
    undo.action.onClick()

    await waitFor(() => expect(restore).toHaveBeenCalledWith('s1'))
    expect(await screen.findByText('Which tray?')).toBeInTheDocument()
    expect(within(rows()[0]!).getByText('Which tray?')).toBeInTheDocument()
  })

  it('keeps a chat it could not delete', async () => {
    const { user } = setup({ remove: vi.fn(async () => Promise.reject(new Error('offline'))) })

    await user.click(screen.getByRole('button', { name: 'Delete Which tray?' }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Couldn't delete the chat. Try again."),
    )
    expect(screen.getByText('Which tray?')).toBeInTheDocument()
  })

  it('says so when Undo fails', async () => {
    const { user } = setup({
      restore: vi.fn(async () => ({ ok: false, error: 'not-found' }) as const),
    })

    await user.click(screen.getByRole('button', { name: 'Delete Which tray?' }))
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    ;(toast.mock.calls[0]?.[1] as { action: { onClick: () => void } }).action.onClick()

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't bring the chat back."))
    expect(screen.queryByText('Which tray?')).not.toBeInTheDocument()
  })
})
