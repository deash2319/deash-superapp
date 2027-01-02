import { fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderNook } from '../nook-test-kit'
import { NookLibraryScreen } from './nook-library.screen'
import { NookSettingsScreen } from './nook-settings.screen'

vi.mock('@/lib/feedback/feedback-entry', () => ({
  FeedbackEntry: ({ appSlug }: { appSlug: string }) => <p>{`feedback for ${appSlug}`}</p>,
}))

it('has feedback, says where books come from, and can empty the sample', async () => {
  await renderNook(
    <>
      <NookSettingsScreen />
      <NookLibraryScreen />
    </>,
  )
  expect(screen.getByText('feedback for nook')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Open Library' })).toHaveAttribute(
    'href',
    'https://openlibrary.org',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Start empty' }))
  expect(await screen.findByText('Your shelves are empty')).toBeInTheDocument()
})
