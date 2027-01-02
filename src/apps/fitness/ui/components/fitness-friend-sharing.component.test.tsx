import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Sharing } from '../hooks/use-fitness-sharing.hook'
import { FriendSharingCard } from './fitness-friend-sharing.component'

const show = (isBusy = false) => {
  const app: Sharing = {
    sharing: { isPaused: false, items: ['workouts'] },
    isBusy,
    setItem: vi.fn(async () => undefined),
    setPaused: vi.fn(async () => undefined),
    preview: null,
    loadPreview: vi.fn(),
  }
  render(<FriendSharingCard sharing={app} />)
  return app
}

it('has a switch for each thing friends can see, and one to pause', () => {
  const app = show()
  const names = screen.getAllByRole('switch').map((each) => each.getAttribute('aria-label'))
  expect(names).toEqual([
    'Workouts',
    'Calories',
    'Protein',
    'Carbs',
    'Fat',
    'How close I am to my targets',
    'Pause sharing',
  ])
  expect(screen.getByRole('switch', { name: 'Workouts' })).toBeChecked()
  expect(screen.getByRole('switch', { name: 'Fat' })).not.toBeChecked()
  fireEvent.click(screen.getByRole('switch', { name: 'Fat' }))
  expect(app.setItem).toHaveBeenCalledWith('fat', true)
  fireEvent.click(screen.getByRole('switch', { name: 'Pause sharing' }))
  expect(app.setPaused).toHaveBeenCalledWith(true)
})

it('waits for one save before the next', () => {
  show(true)
  expect(screen.getByRole('switch', { name: 'Fat' })).toBeDisabled()
})
