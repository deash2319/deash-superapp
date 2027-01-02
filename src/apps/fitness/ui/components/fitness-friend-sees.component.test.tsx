import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Sharing } from '../hooks/use-fitness-sharing.hook'
import { sampleCard } from '../fitness-friend-test-app'
import { FriendSees } from './fitness-friend-sees.component'

const sharing = (preview: Sharing['preview']): Sharing => ({
  sharing: { isPaused: false, items: ['workouts', 'protein'] },
  isBusy: false,
  setItem: vi.fn(),
  setPaused: vi.fn(),
  preview,
  loadPreview: vi.fn(async () => {}),
})

it('makes my card afresh and shows it with the switches behind it', () => {
  const app = sharing(sampleCard({ name: 'Deon' }))
  render(<FriendSees sharing={app} />)
  expect(app.loadPreview).toHaveBeenCalledTimes(1)
  expect(screen.getByText('Your first name · Workouts · Protein')).toBeInTheDocument()
  expect(screen.getByText('Deon')).toBeInTheDocument()
  expect(screen.getByText('East Coast run')).toBeInTheDocument()
})

it.each([
  [undefined, 'Making your card'],
  [null, /could not be made/],
  [{ fc: 1, name: 'Deon', app: '', away: true } as const, /Sharing is paused/],
])('has words for a preview of %j', (preview, words) => {
  render(<FriendSees sharing={sharing(preview)} />)
  expect(screen.getByText(words)).toBeInTheDocument()
})
