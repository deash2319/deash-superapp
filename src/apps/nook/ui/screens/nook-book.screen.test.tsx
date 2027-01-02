import { fireEvent, screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { renderNook, SAMPLE, setSampleDay } from '../nook-test-kit'
import { NookBookScreen } from './nook-book.screen'

beforeAll(setSampleDay)
afterAll(() => vi.useRealTimers())

const open = (bookId: string) => renderNook(<NookBookScreen bookId={bookId} />)
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

it('opens a book being read with a saved line, its place and the way to finish', async () => {
  await open(SAMPLE.reading)
  expect(screen.getByRole('figure')).toHaveTextContent('“She counted the trees twice')
  expect(screen.getByText('320 pages, on Kobo')).toBeInTheDocument()
  expect(screen.getByText('Romance, cosy, family secrets')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'I finished it' })).toHaveAttribute(
    'href',
    `/nook/books/${SAMPLE.reading}/finish`,
  )
  press('+10 pages')
  expect(screen.getByText('Chapter 8, page 152')).toBeInTheDocument()
})

it('starts a book you want to read', async () => {
  await open(SAMPLE.want)
  press('Start reading')
  expect(screen.getByText('Reading now')).toBeInTheDocument()
})

it('carries on with one that was stopped', async () => {
  await open(SAMPLE.stopped)
  press('Carry on reading')
  expect(screen.getByText('Page 60')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Set page' })).toBeInTheDocument()
})

it('shows a finished book’s rating, and can start it again', async () => {
  await open(SAMPLE.finished)
  expect(screen.getByRole('img', { name: '3.5 stars' })).toBeInTheDocument()
  expect(screen.getByText('Finished Jun 14. Only you can see this rating.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Change rating' })).toBeInTheDocument()
  press('Read it again')
  expect(screen.getByText('Not started')).toBeInTheDocument()
})

it('only shows the other person’s book, and can add it to yours', async () => {
  await open(SAMPLE.theirs)
  expect(screen.queryByRole('button', { name: 'Set page' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remove book' })).not.toBeInTheDocument()
  press('Add to my Want to read')
  expect(
    await screen.findByRole('link', { name: 'In your library too, want to read' }),
  ).toBeInTheDocument()
})

it('links to your own copy when you have one', async () => {
  await open(SAMPLE.theirsToo)
  expect(screen.getByRole('link', { name: 'In your library too, finished' })).toBeInTheDocument()
})

it('says when a book is gone', async () => {
  await open('gone')
  expect(screen.getByText('This book is not here')).toBeInTheDocument()
})
