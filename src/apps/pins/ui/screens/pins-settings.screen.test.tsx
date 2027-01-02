import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { usePinsDecide } from '../hooks/use-pins-decide.hook'
import { usePinsStore } from '../hooks/use-pins-store.hook'
import { renderPins } from '../pins-test-kit'
import { PinsSettingsScreen } from './pins-settings.screen'

vi.mock('@/lib/ui/undo-toast', () => ({ toastWithUndo: vi.fn() }))
vi.mock('@/lib/feedback/feedback-entry', () => ({
  FeedbackEntry: ({ appSlug }: { appSlug: string }) => <p>{`feedback for ${appSlug}`}</p>,
}))

const RejectFirst = () => {
  const { data } = usePinsStore()
  const decide = usePinsDecide()
  return (
    <button onClick={() => void decide(data.places.slice(0, 1), 'rejected')}>Reject one</button>
  )
}

it('restores a rejected place', async () => {
  const user = userEvent.setup()
  await renderPins(
    <>
      <PinsSettingsScreen />
      <RejectFirst />
    </>,
  )
  expect(screen.getByText('feedback for pins')).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Rejected' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Reject one' }))
  await user.click(await screen.findByRole('button', { name: 'Restore Tidewater' }))
  expect(screen.queryByRole('button', { name: 'Restore Tidewater' })).toBeNull()
})

it('credits where addresses come from, and can empty the sample', async () => {
  const user = userEvent.setup()
  await renderPins(<PinsSettingsScreen />)
  expect(screen.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute(
    'href',
    'https://www.openstreetmap.org/copyright',
  )
  await user.click(screen.getByRole('button', { name: 'Start empty' }))
  expect(await screen.findByText('loaded')).toBeVisible()
})
