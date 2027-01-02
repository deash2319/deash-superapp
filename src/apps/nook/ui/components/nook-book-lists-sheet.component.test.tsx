import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useNookBook } from '../hooks/use-nook-book.hook'
import { renderNook, SAMPLE } from '../nook-test-kit'
import { NookBookListsSheet } from './nook-book-lists-sheet.component'

const Probe = () => {
  const book = useNookBook(SAMPLE.reading)?.book
  return book && <NookBookListsSheet book={book} isOpen onClose={vi.fn()} />
}

it('puts a book on a list and takes it off', async () => {
  const { app } = await renderNook(<Probe />)
  const list = screen.getByRole('checkbox', { name: 'Holiday reads' })
  expect(list).not.toBeChecked()
  fireEvent.click(list)
  expect(list).toBeChecked()
  await waitFor(async () => {
    const saved = await app.getOverview()
    expect(saved.ok && saved.value.listBooks.some((entry) => entry.bookId === SAMPLE.reading)).toBe(
      true,
    )
  })
  fireEvent.click(list)
  expect(list).not.toBeChecked()
})

it('can make a list on the way', async () => {
  await renderNook(<Probe />)
  fireEvent.click(screen.getByRole('button', { name: 'New list' }))
  expect(screen.getByRole('dialog', { name: 'New list' })).toBeInTheDocument()
})
