import { fireEvent, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { renderNook, setSampleDay } from '../nook-test-kit'
import { NookLibraryScreen, NookTheirsScreen } from './nook-library.screen'

beforeAll(setSampleDay)
afterAll(() => vi.useRealTimers())
beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

it('opens on the book being read, then the shelves, lists and a quote', async () => {
  await renderNook(<NookLibraryScreen />)
  expect(screen.getByRole('region', { name: 'Reading now: The Salt Orchard' })).toBeInTheDocument()
  expect(screen.getByText("You've read 6 days in a row.")).toBeInTheDocument()
  for (const name of ['Want to read', 'Finished', 'Did not finish', 'My lists', 'Quotes']) {
    expect(screen.getByRole('region', { name })).toBeInTheDocument()
  }
  expect(screen.getByRole('link', { name: 'See all 2' })).toHaveAttribute('href', '/nook/quotes')
  expect(screen.getByRole('link', { name: 'Add a book' })).toHaveAttribute('href', '/nook/add')
  expect(screen.getByRole('link', { name: 'Search books' })).toHaveAttribute(
    'href',
    '/nook/shelf/all',
  )
})

it('switches to a shelf of spines and stays there', async () => {
  const { unmount } = await renderNook(<NookLibraryScreen />)
  fireEvent.click(screen.getByRole('button', { name: 'Shelf' }))
  expect(screen.getByRole('link', { name: 'Want to read 3 books' })).toBeInTheDocument()
  unmount()
  await renderNook(<NookLibraryScreen />)
  expect(screen.getByRole('button', { name: 'Shelf' })).toHaveAttribute('aria-pressed', 'true')
})

it('invites a first book', async () => {
  await renderNook(<NookLibraryScreen />, { start: 'empty' })
  expect(screen.getByText('Your shelves are empty')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Settings and feedback' })).toBeInTheDocument()
})

it('has the year beside it on a laptop', async () => {
  stubDesktopWindow()
  await renderNook(<NookLibraryScreen />)
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(screen.getByText('of 15 books this year')).toBeInTheDocument()
})

it('shows the other person’s books to look at only', async () => {
  await renderNook(<NookTheirsScreen />)
  expect(screen.getByRole('heading', { level: 1, name: 'Sam’s books' })).toBeInTheDocument()
  expect(screen.getByText('You can look, but only Sam can change them.')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Add a book' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Update page' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: /^Finished/ })).toHaveAttribute(
    'href',
    '/nook/theirs/finished',
  )
})

it('says when they have none', async () => {
  await renderNook(<NookTheirsScreen />, { start: 'empty' })
  expect(screen.getByText('Sam has not added a book yet')).toBeInTheDocument()
})
