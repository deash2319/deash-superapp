import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ShownFriend } from '../hooks/use-fitness-friends.hook'
import { sampleCard } from '../fitness-friend-test-app'
import { FriendCardView } from './fitness-friend-card.component'

const NOW = new Date(2027, 0, 2, 21, 0)
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  return () => vi.useRealTimers()
})

const show = (change: Partial<ShownFriend>, onOptions = vi.fn()) => {
  const kept = { card: sampleCard(), readAt: NOW.getTime() - 3 * 60_000 }
  render(
    <ul>
      <FriendCardView
        friend={{ id: 'f1', name: 'Ant', state: 'ok', kept, ...change }}
        onOptions={onOptions}
      />
    </ul>,
  )
  return onOptions
}

it('shows the day, the time where they are and how old it is', () => {
  const onOptions = show({})
  expect(screen.getByRole('listitem', { name: 'Ant' })).toHaveTextContent(
    '9 pm where they are · updated 3 min ago',
  )
  expect(screen.getByText('East Coast run')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Options for Ant' }))
  expect(onOptions).toHaveBeenCalled()
})

it('shows last time’s card while it asks', () => {
  show({ state: 'asking' })
  expect(screen.getByText('East Coast run')).toBeInTheDocument()
  expect(screen.queryByText('Asking their app…')).not.toBeInTheDocument()
})

it.each([
  ['asking', 'Asking their app…'],
  ['away', 'Not sharing right now.'],
  ['offline', 'Could not reach their app. Try again later.'],
] as const)('has words for %s with no card', (state, words) => {
  show({ state, kept: null })
  expect(screen.getByText(words)).toBeInTheDocument()
})

it('shows an app that is down with its last card and how old that is', () => {
  show({ state: 'offline', kept: { card: sampleCard(), readAt: NOW.getTime() - 7_200_000 } })
  expect(screen.getByText('Could not reach their app. This is from 2 hr ago.')).toBeInTheDocument()
  expect(screen.getByText('East Coast run')).toBeInTheDocument()
})

it('offers to remove a friend who cut the link', () => {
  const onOptions = show({ state: 'ended', kept: null })
  expect(screen.getByText(/No longer connected/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  expect(onOptions).toHaveBeenCalled()
})
